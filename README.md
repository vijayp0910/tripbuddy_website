# TripBuddy Website Replica

A responsive travel planning website with a Python Flask backend and Gemini AI integration for smart route planning.

## Features
- **Smart Routes**: AI-powered transportation planning with guidance for flights, trains, buses, cars, and mixed transport
- **Interactive Route Planning**: Google Maps integration with real-time route calculation and estimated travel times
- **Location Search**: Autocomplete search boxes for origin and destination with Google Places API
- **Visual Route Display**: Interactive maps showing routes with turn-by-turn directions and distance/time estimates
- **Budget Control**: Choose from budget, moderate, or luxury travel options
- **Responsive Design**: Mobile-first layout with adaptive UI elements
- **User Authentication**: Secure sign-up and sign-in with session management
- **Interactive Trip Planner**: Dynamic form with transportation and budget preferences
- **Gemini AI Integration**: Advanced itinerary generation with transportation optimization
- **Multi-Modal Transport**: Comprehensive routing for different travel modes

## Smart Routes Features
- **Transportation Options**: Airplane ✈️, Train 🚆, Bus 🚌, Car Rental 🚗, Mixed/Local 🚶
- **Budget Levels**: Budget 💰, Moderate 💳, Luxury 💎
- **Route Optimization**: AI-powered path planning and timing recommendations
- **Cost Estimation**: Budget breakdowns for transportation, activities, and meals
- **Practical Tips**: Booking advice, local transport options, and navigation guidance

## Setup
1. Create a virtual environment and install dependencies:

```bash
python -m venv venv
venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

2. Configure API keys:

**Gemini AI (optional):**
- If you have a Google API key, set it as `GEMINI_API_KEY`. The app will send it as `?key=...` automatically.
- If you have an OAuth access token or bearer token, set it as `GEMINI_API_KEY` as well and the app will use `Authorization: Bearer ...`.

**Google Maps (required for route planning):**
- Get a Google Maps API key from [Google Cloud Console](https://console.cloud.google.com/)
- Enable the following APIs:
  - Maps JavaScript API
  - Places API
  - Directions API
- Replace `YOUR_GOOGLE_MAPS_API_KEY` in `templates/index.html` with your actual API key

```powershell
# Set environment variables (optional)
$env:GEMINI_API_KEY = "YOUR_GEMINI_API_KEY"
$env:GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models/text-bison-001:generateText"
```

3. Run the app:

```bash
python app.py
```

## Current Status
- ✅ **Working Features**: User authentication, AI itinerary generation, responsive design
- ⚠️ **Google Maps**: Requires API key setup (see GOOGLE_MAPS_SETUP.md)
- 📍 **Route Planning**: UI ready, shows helpful instructions when Maps unavailable

## Quick Test
1. Visit `http://127.0.0.1:5000`
2. Sign up/Login
3. Click "Plan Smart Routes"
4. See route planning section with instructions
5. Use trip planning form (works without Maps API key)

## Usage
1. **Sign Up/Login**: Create an account or sign in to access trip planning
2. **Plan Your Route**: 
   - Enter starting location and destination in the search boxes
   - Click "Show Route" to see the route on Google Maps with estimated time and distance
   - View turn-by-turn directions and route alternatives
3. **Create Your Itinerary**: 
   - Enter destination, days, preferred transportation, and budget level
   - Click "Generate Smart Route" for AI-powered itinerary
4. **Explore Options**: Try different transport modes and budget levels for varied plans

## Google Maps Integration
- **Route Planning**: Real-time route calculation between any two locations
- **Travel Estimates**: Distance, time, and alternative routes
- **Interactive Maps**: Clickable routes with detailed directions
- **Places Autocomplete**: Smart search suggestions for locations worldwide
- **Responsive Design**: Maps adapt to mobile and desktop screens

## Notes
- User accounts are stored in `users.json` (for demo purposes only)
- Trip planning requires user login
- Passwords are securely hashed
- If `GEMINI_API_KEY` is not provided, the app uses a local itinerary fallback
- Smart Routes optimize for efficiency, cost, and convenience based on your preferences
