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
        reader = PyPDF2.PdfReader(pdf_file)
        text = ""
        for page in reader.pages:
            text += page.extract_text()
        return text
    
    def analyze_machine_specs(self, text):
        """
        Analyze the extracted text to identify machine specifications
        and calculate carbon footprint.
        """
        # Extract key specifications using regex patterns
        specs = {}
        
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
        
        # Energy efficiency suggestions
        if 'power_rating' in specs and specs['power_rating'] > Decimal('5'):
            suggestions.append({
                'title': 'Consider Energy-Efficient Alternatives',
                'description': f'The current machine uses {specs["power_rating"]}kW. Consider newer models with lower power consumption to reduce carbon emissions.',
                'impact': 'High',
                'category': 'Energy'
            })
        
        # Material suggestions
        if 'weight' in specs and specs['weight'] > Decimal('1000'):
            suggestions.append({
                'title': 'Explore Lighter Materials',
                'description': f'The machine weighs {specs["weight"]}kg. Newer models with composite materials can reduce weight and associated carbon footprint.',
                'impact': 'Medium',
                'category': 'Material'
            })
        
        # Runtime optimization
        if 'runtime_hours' in specs and specs['runtime_hours'] > Decimal('1000'):
            suggestions.append({
                'title': 'Optimize Operating Schedule',
                'description': f'Current runtime is {specs["runtime_hours"]} hours. Implementing smart scheduling can reduce unnecessary operation time.',
                'impact': 'High',
                'category': 'Operation'
            })
        
        # Water usage suggestions
        if 'water_usage' in specs and specs['water_usage'] > Decimal('100'):
            suggestions.append({
                'title': 'Implement Water Recycling',
                'description': f'The machine uses {specs["water_usage"]}L of water. Consider implementing a closed-loop water recycling system.',
                'impact': 'Medium',
                'category': 'Water'
            })
        
        # Add general suggestions if we have limited specific data
        if len(suggestions) < 2:
            suggestions.append({
                'title': 'Conduct Energy Audit',
                'description': 'Perform a comprehensive energy audit to identify specific areas for improvement.',
                'impact': 'Medium',
                'category': 'General'
            })
            
            suggestions.append({
                'title': 'Implement Preventive Maintenance',
                'description': 'Regular maintenance can improve efficiency and extend equipment lifespan, reducing waste and resource consumption.',
                'impact': 'Medium',
                'category': 'Maintenance'
            })
        
        return suggestions
    
    def analyze_pdf(self, pdf_file):
        """
        Main method to analyze a PDF file and return carbon footprint data
        and eco-friendly suggestions.
        """
        text = self.extract_text(pdf_file)
        specs = self.analyze_machine_specs(text)
        footprint = self.calculate_carbon_footprint(specs)
        suggestions = self.generate_eco_suggestions(specs, footprint)
        
        return {
            'specifications': specs,
            'carbon_footprint': footprint,
            'suggestions': suggestions
        }