from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from django.shortcuts import get_object_or_404
from decimal import Decimal

from .models import Simulation, SimulationParameter, SimulationResult
from .serializers import (
    SimulationSerializer,
    SimulationParameterSerializer,
    SimulationResultSerializer,
    CreateSimulationSerializer
)
from recommendations.pdf_analyzer import PDFAnalyzer
from rest_framework import permissions
from decimal import Decimal


class SimulationListView(generics.ListCreateAPIView):
    """View for listing and creating simulations."""
    serializer_class = SimulationSerializer
    permission_classes = [permissions.IsAuthenticated]
    
    def get_queryset(self):
        return Simulation.objects.filter(user=self.request.user)
    
    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class SimulationDetailView(generics.RetrieveUpdateDestroyAPIView):
    """View for retrieving, updating, and deleting a simulation."""
    serializer_class = SimulationSerializer
    permission_classes = [permissions.IsAuthenticated]
    
    def get_queryset(self):
        return Simulation.objects.filter(user=self.request.user)


class CreateSimulationView(APIView):
    """View for creating a new simulation with parameters."""
    permission_classes = [permissions.IsAuthenticated]
    
    def post(self, request):
        serializer = CreateSimulationSerializer(data=request.data)
        if serializer.is_valid():
            simulation = serializer.save(user=request.user)
            
            # Create simulation parameters if provided
            parameters_data = request.data.get('parameters', [])
            for param_data in parameters_data:
                param_data['simulation'] = simulation.id
                param_serializer = SimulationParameterSerializer(data=param_data)
                if param_serializer.is_valid():
                    param_serializer.save()
            
            return Response(SimulationSerializer(simulation).data, status=status.HTTP_201_CREATED)
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class RunSimulationView(APIView):
    """View for running a simulation and calculating results."""
    permission_classes = [permissions.IsAuthenticated]
    
    def post(self, request, pk):
        simulation = get_object_or_404(Simulation, pk=pk, user=request.user)
        
        # Update status to running
        simulation.status = 'running'
        simulation.save()
        
        try:
            # TODO: Implement actual simulation logic
            # This would calculate the environmental impact based on parameters
            
            # Placeholder calculations
            base_carbon = Decimal('100.00')  # Example base values
            base_water = Decimal('500.00')
            base_energy = Decimal('50.00')
            base_cost = Decimal('1000.00')
            
            # Simulate some improvements (placeholder logic)
            simulated_carbon = base_carbon * Decimal('0.85')  # 15% reduction
            simulated_water = base_water * Decimal('0.90')    # 10% reduction
            simulated_energy = base_energy * Decimal('0.80')  # 20% reduction
            simulated_cost = base_cost * Decimal('0.95')      # 5% reduction
            
            # Update simulation with results
            simulation.base_carbon_footprint = base_carbon
            simulation.base_water_usage = base_water
            simulation.base_energy_usage = base_energy
            simulation.base_cost = base_cost
            
            simulation.simulated_carbon_footprint = simulated_carbon
            simulation.simulated_water_usage = simulated_water
            simulation.simulated_energy_usage = simulated_energy
            simulation.simulated_cost = simulated_cost
            
            simulation.carbon_reduction = base_carbon - simulated_carbon
            simulation.water_reduction = base_water - simulated_water
            simulation.energy_reduction = base_energy - simulated_energy
            simulation.cost_savings = base_cost - simulated_cost
            
            simulation.status = 'completed'
            simulation.save()
            
            # Create detailed results
            result_data = {
                'carbon_breakdown': {
                    'materials': float(simulated_carbon * Decimal('0.6')),
                    'transport': float(simulated_carbon * Decimal('0.2')),
                    'energy': float(simulated_carbon * Decimal('0.2')),
                },
                'water_breakdown': {
                    'direct_usage': float(simulated_water * Decimal('0.7')),
                    'indirect_usage': float(simulated_water * Decimal('0.3')),
                },
                'energy_breakdown': {
                    'electricity': float(simulated_energy * Decimal('0.5')),
                    'fuel': float(simulated_energy * Decimal('0.3')),
                    'renewable': float(simulated_energy * Decimal('0.2')),
                },
                'cost_breakdown': {
                    'materials': float(simulated_cost * Decimal('0.4')),
                    'energy': float(simulated_cost * Decimal('0.3')),
                    'labor': float(simulated_cost * Decimal('0.3')),
                },
                'recommendations': [
                    'Consider switching to recycled materials',
                    'Optimize transportation routes',
                    'Implement energy-efficient processes'
                ],
                'implementation_steps': [
                    'Audit current material usage',
                    'Research alternative suppliers',
                    'Calculate ROI for changes'
                ]
            }
            
            # Save or update detailed results
            result, created = SimulationResult.objects.get_or_create(
                simulation=simulation,
                defaults={
                    'carbon_breakdown': result_data['carbon_breakdown'],
                    'water_breakdown': result_data['water_breakdown'],
                    'energy_breakdown': result_data['energy_breakdown'],
                    'cost_breakdown': result_data['cost_breakdown'],
                    'recommendations': result_data['recommendations'],
                    'implementation_steps': result_data['implementation_steps'],
                    'confidence_level': Decimal('0.85')
                }
            )
            
            if not created:
                # Update existing result
                result.carbon_breakdown = result_data['carbon_breakdown']
                result.water_breakdown = result_data['water_breakdown']
                result.energy_breakdown = result_data['energy_breakdown']
                result.cost_breakdown = result_data['cost_breakdown']
                result.recommendations = result_data['recommendations']
                result.implementation_steps = result_data['implementation_steps']
                result.save()
            
            return Response({
                'message': 'Simulation completed successfully',
                'simulation': SimulationSerializer(simulation).data
            }, status=status.HTTP_200_OK)
            
        except Exception as e:
            simulation.status = 'failed'
            simulation.save()
            return Response({
                'error': f'Simulation failed: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class SimulationResultsView(APIView):
    """View for retrieving detailed simulation results."""
    permission_classes = [permissions.IsAuthenticated]
    
    def get(self, request, pk):
        simulation = get_object_or_404(Simulation, pk=pk, user=request.user)
        
        try:
            result = simulation.detailed_result
            return Response(SimulationResultSerializer(result).data, status=status.HTTP_200_OK)
        except SimulationResult.DoesNotExist:
            return Response({
                'error': 'No detailed results available for this simulation'
            }, status=status.HTTP_404_NOT_FOUND)


class SimulationTemplatesView(APIView):
    """View for retrieving simulation templates."""
    permission_classes = [permissions.IsAuthenticated]
    
    def get(self, request):
        templates = [
            {
                'id': 'material_substitution',
                'name': 'Material Substitution',
                'description': 'Simulate the impact of switching to more sustainable materials',
                'parameters': [
                    {'type': 'material', 'name': 'Current Material', 'required': True},
                    {'type': 'material', 'name': 'Alternative Material', 'required': True},
                    {'type': 'quantity', 'name': 'Quantity', 'required': True}
                ]
            },
            {
                'id': 'supplier_change',
                'name': 'Supplier Change',
                'description': 'Analyze the environmental impact of changing suppliers',
                'parameters': [
                    {'type': 'supplier', 'name': 'Current Supplier', 'required': True},
                    {'type': 'supplier', 'name': 'New Supplier', 'required': True},
                    {'type': 'custom', 'name': 'Transportation Distance', 'required': False}
                ]
            },
            {
                'id': 'energy_efficiency',
                'name': 'Energy Efficiency',
                'description': 'Simulate energy-saving measures and their impact',
                'parameters': [
                    {'type': 'energy', 'name': 'Current Energy Usage', 'required': True},
                    {'type': 'energy', 'name': 'Proposed Energy Usage', 'required': True},
                    {'type': 'custom', 'name': 'Implementation Cost', 'required': False}
                ]
            }
        ]
        
        return Response(templates, status=status.HTTP_200_OK) 


class SimulateView(APIView):
    """Simple stateless simulation endpoint.

    Accepts JSON with machine parameters and returns recalculated carbon
    footprint using the same formulae as the project's PDF analyzer.
    This endpoint is intentionally lightweight so it can be used for
    interactive UI previews without persisting simulations.
    """
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        # Expected fields (all numeric where applicable):
        # power_rating (kW), runtime_hours, efficiency_percent (0-100),
        # water_liters, fuel_type ("Electricity"|"Diesel"|"Gas"), load_percent (0-100)
        data = request.data or {}

        # Build specs dict compatible with PDFAnalyzer.calculate_carbon_footprint
        specs = {}
        try:
            if 'power_rating' in data and data['power_rating'] not in [None, '']:
                specs['power_rating'] = Decimal(str(data.get('power_rating', '0')))
            if 'runtime_hours' in data and data['runtime_hours'] not in [None, '']:
                specs['runtime_hours'] = Decimal(str(data.get('runtime_hours', '0')))
            if 'weight' in data and data['weight'] not in [None, '']:
                specs['weight'] = Decimal(str(data.get('weight')))
            if 'water_liters' in data and data['water_liters'] not in [None, '']:
                specs['water_usage'] = Decimal(str(data.get('water_liters', '0')))

            # Apply load and efficiency adjustments to energy calculation later
            load_pct = Decimal(str(data.get('load_percent', 100)))
            efficiency_pct = Decimal(str(data.get('efficiency_percent', 100)))
            # Guard against zero efficiency
            if efficiency_pct <= 0:
                efficiency_pct = Decimal('100')

            # Use PDFAnalyzer logic but incorporate load & efficiency
            analyzer = PDFAnalyzer()

            # Calculate base footprint (without modifications) if provided
            base_footprint = None
            if 'base' in data and isinstance(data['base'], dict):
                # Allow callers to pass a precomputed base footprint
                base_footprint = data['base']

            # Compute energy consumption with load and efficiency adjustments
            simulated_specs = specs.copy()
            if 'power_rating' in specs and 'runtime_hours' in specs:
                # energy = power * runtime * (load/100) / (efficiency/100)
                power = specs['power_rating']
                runtime = specs['runtime_hours']
                energy_kwh = power * runtime * (load_pct / Decimal('100')) / (efficiency_pct / Decimal('100'))
                # We temporarily inject a derived field to allow PDFAnalyzer to compute
                simulated_specs['energy_consumption_derived_kwh'] = energy_kwh

                # PDFAnalyzer expects power_rating*runtime; we keep that as-is for backward compatibility
                # but the derived energy above will be used to compute the final energy footprint if present.

            # Calculate footprint using analyzer
            footprint = analyzer.calculate_carbon_footprint(specs)

            # If we computed a derived energy_kwh, override the energy part
            if 'energy_consumption_derived_kwh' in simulated_specs:
                derived = simulated_specs['energy_consumption_derived_kwh']
                footprint['energy'] = (derived * analyzer.carbon_factors['energy'])
                # Recompute total
                footprint['total'] = sum(v for k, v in footprint.items() if k != 'total')

            # Build simulated footprint applying requested percent changes (if any)
            # The client may request direct modifications like reduce_runtime_pct, increase_efficiency_pct
            # For this endpoint we use the provided specs as the simulated scenario.

            # Generate suggestions using analyzer
            suggestions = analyzer.generate_eco_suggestions(specs, footprint)

            # Prepare response structure
            response = {
                'input_parameters': data,
                'simulated_specifications': {k: (float(v) if isinstance(v, Decimal) else v) for k, v in specs.items()},
                'simulated_footprint': {k: float(v) for k, v in footprint.items()},
                'suggestions': suggestions,
            }

            # If a base footprint was provided, compute deltas
            if base_footprint:
                try:
                    base_total = Decimal(str(base_footprint.get('total', 0)))
                    sim_total = Decimal(str(response['simulated_footprint'].get('total', 0)))
                    delta = (sim_total - base_total)
                    pct = (delta / base_total * Decimal('100')) if base_total != 0 else None
                    response['delta'] = {'absolute_kgco2e': float(delta), 'percent': float(pct) if pct is not None else None}
                except Exception:
                    response['delta'] = None

            return Response(response, status=status.HTTP_200_OK)

        except Exception as e:
            return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)