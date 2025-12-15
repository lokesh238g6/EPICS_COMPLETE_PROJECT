import PyPDF2
import re
from decimal import Decimal

class PDFAnalyzer:
    """
    Analyzes PDF files to extract machine specifications and calculate carbon footprint.
    """
    
    def __init__(self):
        # Carbon footprint factors (kg CO2e per unit)
        self.carbon_factors = {
            'energy': Decimal('0.5'),  # per kW
            'material': Decimal('2.5'),  # per kg of material
            'waste': Decimal('1.8'),  # per kg of waste
            'water': Decimal('0.001'),  # per liter
        }
    
    def extract_text(self, pdf_file):
        """Extract text from a PDF file."""
        try:
            reader = PyPDF2.PdfReader(pdf_file)
            text = ""
            for page in reader.pages:
                text += page.extract_text()
            return text
        except Exception as e:
            print(f"Error extracting text from PDF: {e}")
            return ""
    
    def analyze_machine_specs(self, text):
        """
        Analyze the extracted text to identify machine specifications
        and calculate carbon footprint.
        """
        # Extract key specifications using regex patterns
        specs = {}
        
        # If text is empty or too short, it's an unrelated file
        if not text or len(text) < 50:
            specs['unrelated_file'] = True
            return specs
            
        text_lower = text.lower()
        
        # Check if this looks like a machine specification document
        # Must have specific machine-related keywords AND technical specification keywords
        machine_keywords = ['machine', 'equipment', 'motor', 'pump', 'generator', 'turbine', 'compressor', 'model', 'serial']
        technical_keywords = ['power', 'energy', 'consumption', 'efficiency', 'rating', 'voltage', 'watt', 'kw', 'horsepower', 'hp']
        specification_keywords = ['specification', 'specifications', 'specs', 'technical', 'datasheet', 'manual']
        measurement_keywords = ['weight', 'dimensions', 'capacity', 'rpm', 'pressure', 'temperature', 'kg', 'ton', 'lbs']
        
        # Count keywords from each category
        has_machine = any(keyword in text_lower for keyword in machine_keywords)
        has_technical = any(keyword in text_lower for keyword in technical_keywords)
        has_specification = any(keyword in text_lower for keyword in specification_keywords)
        has_measurement = any(keyword in text_lower for keyword in measurement_keywords)
        
        # Document MUST have machine keywords AND at least 2 of the other categories
        category_count = sum([has_technical, has_specification, has_measurement])
        
        if not has_machine or category_count < 2:
            specs['unrelated_file'] = True
            return specs
        
        # Power rating
        power_match = re.search(r'Power Rating[:\s]+([0-9.]+)\s*(?:kW|KW)', text, re.IGNORECASE)
        if power_match:
            specs['power_rating'] = Decimal(power_match.group(1))
        
        # Weight
        weight_match = re.search(r'Weight[:\s]+([0-9.]+)\s*(?:kg|KG)', text, re.IGNORECASE)
        if weight_match:
            specs['weight'] = Decimal(weight_match.group(1))
        
        # Runtime hours
        runtime_match = re.search(r'Runtime Hours[:\s]+([0-9.]+)', text, re.IGNORECASE)
        if runtime_match:
            specs['runtime_hours'] = Decimal(runtime_match.group(1))
        
        # Water usage (if available)
        water_match = re.search(r'Water Usage[:\s]+([0-9.]+)\s*(?:L|l)', text, re.IGNORECASE)
        if water_match:
            specs['water_usage'] = Decimal(water_match.group(1))
        
        # Check if this is an unrelated file (no relevant specifications found)
        if not any(key in specs for key in ['power_rating', 'weight', 'runtime_hours', 'water_usage']):
            specs['unrelated_file'] = True
        
        return specs
    
    def calculate_carbon_footprint(self, specs):
        """
        Calculate carbon footprint based on machine specifications.
        Returns a breakdown of carbon emissions by category.
        """
        footprint = {
            'energy': Decimal('0'),
            'material': Decimal('0'),
            'waste': Decimal('0'),
            'water': Decimal('0'),
            'total': Decimal('0')
        }
        
        # If this is an unrelated file, return zero impact with a special flag
        if 'unrelated_file' in specs and specs['unrelated_file']:
            # Force total to be exactly 0 to trigger the "000" display
            footprint['total'] = Decimal('0')
            return footprint
        
        # Energy consumption
        if 'power_rating' in specs and 'runtime_hours' in specs:
            energy_consumption = specs['power_rating'] * specs['runtime_hours']
            footprint['energy'] = energy_consumption * self.carbon_factors['energy']
        
        # Material impact (based on machine weight)
        if 'weight' in specs:
            footprint['material'] = specs['weight'] * self.carbon_factors['material']
        
        # Waste generation (estimated as 10% of weight)
        if 'weight' in specs:
            waste_estimate = specs['weight'] * Decimal('0.1')
            footprint['waste'] = waste_estimate * self.carbon_factors['waste']
        
        # Water usage
        if 'water_usage' in specs:
            footprint['water'] = specs['water_usage'] * self.carbon_factors['water']
        
        # Calculate total footprint
        footprint['total'] = sum(v for k, v in footprint.items() if k != 'total')
        
        return footprint
    
    def generate_eco_suggestions(self, specs, footprint):
        """
        Generate eco-friendly suggestions based on the machine specifications
        and calculated carbon footprint.
        """
        suggestions = []
        
        # For unrelated files, return a specific message
        if 'unrelated_file' in specs and specs['unrelated_file']:
            suggestions.append({
                'title': 'Unrelated File Detected',
                'description': 'This file does not contain relevant machine specifications. Please upload a machine specification document for accurate carbon footprint analysis.',
                'impact': 'None',
                'category': 'Information'
            })
            return suggestions
        
        # Calculate total footprint for context-aware suggestions
        total_footprint = footprint.get('total', Decimal('0'))
        
        # ENERGY-RELATED SUGGESTIONS (Multiple variants based on power rating)
        if 'power_rating' in specs:
            power = specs['power_rating']
            
            if power > Decimal('20'):
                suggestions.append({
                    'title': 'Upgrade to Variable Frequency Drive (VFD)',
                    'description': f'Your machine operates at {power}kW. Installing a VFD can reduce energy consumption by 20-50% by dynamically adjusting motor speed to match demand.',
                    'impact': 'High',
                    'category': 'Energy'
                })
                suggestions.append({
                    'title': 'Consider High-Efficiency Motor Replacement',
                    'description': f'With {power}kW power consumption, upgrading to IE3 or IE4 rated motors can reduce energy use by 3-8%, with ROI typically within 2-3 years.',
                    'impact': 'High',
                    'category': 'Energy'
                })
            elif power > Decimal('10'):
                suggestions.append({
                    'title': 'Implement Power Factor Correction',
                    'description': f'At {power}kW, poor power factor can increase energy costs by 10-15%. Install capacitor banks to improve efficiency and reduce utility penalties.',
                    'impact': 'Medium',
                    'category': 'Energy'
                })
                suggestions.append({
                    'title': 'Install Smart Energy Monitoring',
                    'description': f'Deploy IoT-based energy monitors to track real-time consumption patterns and identify peak usage periods for optimization.',
                    'impact': 'Medium',
                    'category': 'Energy'
                })
            elif power > Decimal('5'):
                suggestions.append({
                    'title': 'Consider Energy-Efficient Alternatives',
                    'description': f'The current machine uses {power}kW. Newer models with advanced motor designs can offer 15-30% better energy efficiency.',
                    'impact': 'Medium',
                    'category': 'Energy'
                })
                suggestions.append({
                    'title': 'Optimize Load Management',
                    'description': f'At {power}kW, ensure the machine operates at 75-90% of rated capacity for optimal efficiency. Under-loading increases specific energy consumption.',
                    'impact': 'Low',
                    'category': 'Energy'
                })
            
            # Additional energy suggestions
            suggestions.append({
                'title': 'Implement Automatic Shutdown Controls',
                'description': 'Install programmable timers or occupancy sensors to automatically power down equipment during idle periods, reducing standby energy waste.',
                'impact': 'Medium',
                'category': 'Energy'
            })
        
        # RUNTIME & OPERATIONAL SUGGESTIONS
        if 'runtime_hours' in specs:
            runtime = specs['runtime_hours']
            
            if runtime > Decimal('5000'):
                suggestions.append({
                    'title': 'Implement Predictive Maintenance Strategy',
                    'description': f'With {runtime} operating hours, predictive maintenance using vibration analysis and thermal imaging can reduce unplanned downtime by 50% and extend equipment life by 20%.',
                    'impact': 'High',
                    'category': 'Operation'
                })
                suggestions.append({
                    'title': 'Conduct Operational Efficiency Assessment',
                    'description': f'At {runtime} hours of operation, a comprehensive efficiency audit can identify optimization opportunities worth 10-25% energy savings.',
                    'impact': 'High',
                    'category': 'Operation'
                })
            elif runtime > Decimal('2000'):
                suggestions.append({
                    'title': 'Optimize Operating Schedule',
                    'description': f'Current runtime of {runtime} hours suggests opportunities for load shifting to off-peak hours, potentially reducing energy costs by 15-30%.',
                    'impact': 'Medium',
                    'category': 'Operation'
                })
                suggestions.append({
                    'title': 'Implement Batch Processing Optimization',
                    'description': f'Consolidate operations into optimized batch cycles to reduce start-stop cycles and improve overall efficiency.',
                    'impact': 'Medium',
                    'category': 'Operation'
                })
            elif runtime > Decimal('1000'):
                suggestions.append({
                    'title': 'Review Operating Parameters',
                    'description': f'With {runtime} hours of use, regular calibration and parameter optimization can maintain peak efficiency and prevent degradation.',
                    'impact': 'Low',
                    'category': 'Operation'
                })
        
        # MATERIAL & MANUFACTURING SUGGESTIONS
        if 'weight' in specs:
            weight = specs['weight']
            
            if weight > Decimal('5000'):
                suggestions.append({
                    'title': 'Evaluate Lightweight Composite Materials',
                    'description': f'Machine weight of {weight}kg suggests potential for structural optimization. Advanced composites can reduce weight by 20-40% while maintaining strength.',
                    'impact': 'High',
                    'category': 'Material'
                })
                suggestions.append({
                    'title': 'Assess Design for Disassembly',
                    'description': f'Heavy equipment ({weight}kg) should be designed for easy disassembly to enable component reuse and material recovery at end-of-life.',
                    'impact': 'Medium',
                    'category': 'Material'
                })
            elif weight > Decimal('1000'):
                suggestions.append({
                    'title': 'Explore Lighter Materials & Design Optimization',
                    'description': f'The machine weighs {weight}kg. Topology optimization and aluminum alloy substitutions can reduce embodied carbon by 15-35%.',
                    'impact': 'Medium',
                    'category': 'Material'
                })
                suggestions.append({
                    'title': 'Source Recycled Material Content',
                    'description': f'Specify minimum recycled content for materials. Using 30-50% recycled steel/aluminum can cut embodied carbon by 25-40%.',
                    'impact': 'Medium',
                    'category': 'Material'
                })
            
            # Waste reduction based on weight
            suggestions.append({
                'title': 'Establish Equipment Refurbishment Program',
                'description': 'Develop partnerships with refurbishment specialists to extend equipment life and recover 70-80% of material value at end-of-life.',
                'impact': 'Medium',
                'category': 'Material'
            })
        
        # WATER EFFICIENCY SUGGESTIONS
        if 'water_usage' in specs:
            water = specs['water_usage']
            
            if water > Decimal('500'):
                suggestions.append({
                    'title': 'Install Closed-Loop Water Recycling System',
                    'description': f'High water usage ({water}L) can be reduced by 80-95% with closed-loop recycling and filtration systems, with 1-2 year payback.',
                    'impact': 'High',
                    'category': 'Water'
                })
                suggestions.append({
                    'title': 'Implement Water Quality Monitoring',
                    'description': f'Advanced monitoring can optimize treatment cycles and reduce water waste by 20-30%, while extending system life.',
                    'impact': 'Medium',
                    'category': 'Water'
                })
            elif water > Decimal('100'):
                suggestions.append({
                    'title': 'Upgrade to Low-Flow Cooling Systems',
                    'description': f'Current water usage of {water}L can be reduced by 40-60% with modern low-flow cooling technologies and heat exchangers.',
                    'impact': 'Medium',
                    'category': 'Water'
                })
                suggestions.append({
                    'title': 'Harvest and Reuse Process Water',
                    'description': f'Implement water capture and reuse systems to reduce fresh water demand by 30-50%.',
                    'impact': 'Medium',
                    'category': 'Water'
                })
        
        # FOOTPRINT-BASED STRATEGIC SUGGESTIONS
        if total_footprint > Decimal('500'):
            suggestions.append({
                'title': 'Consider Renewable Energy Integration',
                'description': f'High carbon footprint ({total_footprint:.1f} kg CO₂e) indicates significant opportunity for on-site solar/wind to offset 30-100% of emissions.',
                'impact': 'High',
                'category': 'Energy'
            })
            suggestions.append({
                'title': 'Explore Carbon Offset & Neutrality Programs',
                'description': f'With {total_footprint:.1f} kg CO₂e emissions, certified carbon offset projects can achieve neutrality at $5-15 per ton while supporting reforestation.',
                'impact': 'Medium',
                'category': 'Strategy'
            })
        elif total_footprint > Decimal('200'):
            suggestions.append({
                'title': 'Implement Energy Management System (ISO 50001)',
                'description': f'Moderate footprint ({total_footprint:.1f} kg CO₂e) can be reduced 10-20% through systematic energy management and continuous improvement.',
                'impact': 'Medium',
                'category': 'Strategy'
            })
        
        # GENERAL BEST PRACTICES (Always include some of these)
        general_suggestions = [
            {
                'title': 'Conduct Comprehensive Energy Audit',
                'description': 'A detailed energy audit by certified professionals can identify 15-30% savings opportunities across electrical, thermal, and mechanical systems.',
                'impact': 'High',
                'category': 'General'
            },
            {
                'title': 'Train Operators on Energy-Efficient Practices',
                'description': 'Operator behavior impacts efficiency by 10-20%. Training programs on optimal settings, startup/shutdown procedures, and maintenance awareness pay back quickly.',
                'impact': 'Medium',
                'category': 'General'
            },
            {
                'title': 'Implement Waste Heat Recovery',
                'description': 'Capture and reuse waste heat for space heating, water heating, or preheating processes. Typical savings: 10-30% of thermal energy costs.',
                'impact': 'Medium',
                'category': 'Energy'
            },
            {
                'title': 'Optimize HVAC & Compressed Air Systems',
                'description': 'Compressed air leaks waste 20-30% of energy. Regular audits and repairs, plus HVAC optimization, can reduce facility energy use by 15-25%.',
                'impact': 'Medium',
                'category': 'General'
            },
            {
                'title': 'Establish Green Procurement Standards',
                'description': 'Require suppliers to disclose carbon footprints and prioritize low-carbon alternatives. Supply chain typically accounts for 60-80% of total emissions.',
                'impact': 'High',
                'category': 'Strategy'
            },
            {
                'title': 'Join Industry Sustainability Consortiums',
                'description': 'Collaborate with peers on shared sustainability challenges, benchmark performance, and access proven best practices and technologies.',
                'impact': 'Low',
                'category': 'Strategy'
            },
            {
                'title': 'Pursue Energy Star or Similar Certifications',
                'description': 'Certification programs provide structured frameworks for improvement and can unlock incentives, grants, and preferential customer terms.',
                'impact': 'Medium',
                'category': 'Strategy'
            }
        ]
        
        # Add 2-3 general suggestions if we have room
        import random
        remaining_slots = max(0, 12 - len(suggestions))
        if remaining_slots > 0:
            # Shuffle and take up to remaining_slots suggestions
            random.shuffle(general_suggestions)
            suggestions.extend(general_suggestions[:min(remaining_slots, 3)])
        
        # If still too few suggestions, add more general ones
        if len(suggestions) < 8:
            additional_general = [
                {
                    'title': 'Install LED Lighting Throughout Facility',
                    'description': 'LED upgrades reduce lighting energy by 50-75% with 3-5 year payback. Include occupancy sensors and daylight harvesting for additional 20-30% savings.',
                    'impact': 'Medium',
                    'category': 'Energy'
                },
                {
                    'title': 'Implement Regular Equipment Maintenance',
                    'description': 'Preventive maintenance improves efficiency 5-15%, extends lifespan 20-40%, and reduces emergency repairs and associated waste.',
                    'impact': 'Medium',
                    'category': 'Maintenance'
                },
                {
                    'title': 'Monitor & Report Carbon Metrics',
                    'description': 'Deploy automated carbon tracking systems to monitor progress, identify trends, and meet emerging regulatory reporting requirements.',
                    'impact': 'Low',
                    'category': 'Strategy'
                }
            ]
            suggestions.extend(additional_general[:max(0, 8 - len(suggestions))])
        
        return suggestions
    
    def analyze_pdf(self, pdf_file):
        """
        Main method to analyze a PDF file and return carbon footprint data
        and eco-friendly suggestions.
        """
        text = self.extract_text(pdf_file)
        specs = self.analyze_machine_specs(text)
        
        # Force unrelated file flag for files without machine details
        is_unrelated = 'unrelated_file' in specs and specs['unrelated_file']
        if is_unrelated:
            # Return exactly 000 for unrelated files
            return {
                'specifications': {'unrelated_file': True},
                'carbon_footprint': {
                    'energy': 0,
                    'material': 0,
                    'waste': 0,
                    'water': 0,
                    'total': 0
                },
                'suggestions': ['This file does not contain machine specifications. Environmental impact is 000.']
            }
        
        footprint = self.calculate_carbon_footprint(specs)
        suggestions = self.generate_eco_suggestions(specs, footprint)
        
        return {
            'specifications': specs,
            'carbon_footprint': footprint,
            'suggestions': suggestions
        }