const landingPage = document.getElementById('landing-page');
const formPage = document.getElementById('form-page');
const loginPage = document.getElementById('login-page');
const budgetPage = document.getElementById('budget-page');
const googleMapsPage = document.getElementById('google-maps-page');
const multiModalPage = document.getElementById('multi-modal-page');
const resultCard = document.getElementById('result-card');
const resultText = document.getElementById('result-text');
const formStatus = document.getElementById('form-status');
const loginStatus = document.getElementById('login-status');

let map;
let routeLayer;
let lastRouteDistanceKm = null;

function initMap() {
    const mapElement = document.getElementById('map');
    const mapContainer = document.getElementById('map-container');

    if (!mapElement || !mapContainer) {
        return;
    }

    const indiaBounds = L.latLngBounds(
        L.latLng(6.5, 68.0),
        L.latLng(36.0, 98.0)
    );

    mapContainer.classList.remove('hidden');

    if (!map) {
        map = L.map(mapElement, {
            maxBounds: indiaBounds,
            maxBoundsViscosity: 0.8,
            minZoom: 4,
            maxZoom: 10,
        }).setView([22.0, 79.0], 5);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
            maxZoom: 19,
        }).addTo(map);
        routeLayer = L.layerGroup().addTo(map);
    }

    requestAnimationFrame(() => {
        map.invalidateSize();
    });
}

async function geocodeLocation(searchText) {
    const params = new URLSearchParams({
        q: searchText,
        format: 'json',
        limit: 1,
        countrycodes: 'in',
        addressdetails: 1,
    });
    const response = await fetch(`https://nominatim.openstreetmap.org/search?${params}`);
    if (!response.ok) {
        throw new Error('Geocoding service unavailable.');
    }
    const results = await response.json();
    if (!results || results.length === 0) {
        throw new Error(`Unable to find location for "${searchText}".`);
    }
    return {
        lat: parseFloat(results[0].lat),
        lon: parseFloat(results[0].lon),
        label: results[0].display_name,
    };
}

async function estimateRouteDistance(origin, destination) {
    const originData = await geocodeLocation(origin);
    const destinationData = await geocodeLocation(destination);
    const routeUrl = `https://router.project-osrm.org/route/v1/driving/${originData.lon},${originData.lat};${destinationData.lon},${destinationData.lat}?overview=false`;
    const response = await fetch(routeUrl);
    if (!response.ok) {
        throw new Error('Routing service unavailable.');
    }
    const data = await response.json();
    if (!data.routes || data.routes.length === 0) {
        throw new Error('No route was found for the requested locations.');
    }
    return data.routes[0].distance / 1000;
}

async function calculateRoute() {
    const origin = document.getElementById('origin').value.trim();
    const destination = document.getElementById('destination-route').value.trim();
    const routeInfo = document.getElementById('route-info');
    const routeSummary = document.getElementById('route-summary');
    const routeBtn = document.getElementById('route-btn');

    if (!origin || !destination) {
        routeSummary.textContent = 'Please enter both a starting point and a destination.';
        routeInfo.classList.remove('hidden');
        return;
    }

    routeInfo.classList.remove('hidden');
    routeSummary.textContent = 'Looking up route...';
    routeBtn.disabled = true;

    try {
        const originData = await geocodeLocation(origin);
        const destinationData = await geocodeLocation(destination);
        const routeUrl = `https://router.project-osrm.org/route/v1/driving/${originData.lon},${originData.lat};${destinationData.lon},${destinationData.lat}?overview=full&geometries=geojson`;
        const response = await fetch(routeUrl);
        if (!response.ok) {
            throw new Error('Routing service unavailable.');
        }
        const data = await response.json();
        if (!data.routes || data.routes.length === 0) {
            throw new Error('No route was found for the requested locations.');
        }

        initMap();
        routeLayer.clearLayers();

        const route = data.routes[0];
        const coordinates = route.geometry.coordinates.map(([lon, lat]) => [lat, lon]);
        const polyline = L.polyline(coordinates, {
            color: '#10b981',
            weight: 5,
            opacity: 0.85,
        }).addTo(routeLayer);

        L.marker([originData.lat, originData.lon])
            .bindPopup(`<strong>Start</strong><br>${originData.label}`)
            .addTo(routeLayer);
        L.marker([destinationData.lat, destinationData.lon])
            .bindPopup(`<strong>End</strong><br>${destinationData.label}`)
            .addTo(routeLayer);

        document.getElementById('map-container').classList.remove('hidden');
        requestAnimationFrame(() => {
            map.invalidateSize();
            map.fitBounds(polyline.getBounds(), { padding: [50, 50] });
        });

        const distanceKm = route.distance / 1000;
        lastRouteDistanceKm = distanceKm;

        routeSummary.innerHTML = `
            <p><strong>From:</strong> ${originData.label}</p>
            <p><strong>To:</strong> ${destinationData.label}</p>
            <p><strong>Distance:</strong> ${distanceKm.toFixed(1)} km</p>
            <p><strong>Estimated time:</strong> ${ Math.ceil(route.duration / 60) } min</p>
        `;
        document.getElementById('map-container').classList.remove('hidden');
    } catch (error) {
        routeSummary.textContent = error.message;
        document.getElementById('map-container').classList.add('hidden');
    } finally {
        routeBtn.disabled = false;
    }
}

async function calculateBudgetEstimate() {
    const budgetDestination = document.getElementById('budget-destination');
    const destinationInput = budgetDestination?.value.trim() ? budgetDestination : document.getElementById('destination');
    const destination = destinationInput?.value.trim() || 'your destination';
    const days = Number(document.getElementById('budget-days')?.value || 3);
    const budget = document.getElementById('budget-plan')?.value || 'moderate';
    const transport = document.getElementById('budget-transport')?.value || 'any';

    const hotelRates = {
        budget: 1800,
        moderate: 3200,
        luxury: 6200,
    };
    const mealRate = {
        budget: 800,
        moderate: 1400,
        luxury: 2600,
    };
    const localTransportRate = {
        budget: 500,
        moderate: 1000,
        luxury: 1900,
    };
    const ticketMarkup = transport === 'flight' ? 1.25 : transport === 'train' ? 0.9 : transport === 'bus' ? 0.75 : 1.0;

    const hotelCost = hotelRates[budget] * days;
    const mealsCost = mealRate[budget] * days;
    const transportCost = Math.round((localTransportRate[budget] * days) * ticketMarkup);
    const contingency = Math.round((hotelCost + mealsCost + transportCost) * 0.12);
    const total = hotelCost + mealsCost + transportCost + contingency;

    document.getElementById('budget-result').innerHTML = `
        <div class="budget-summary">
            <p><strong>Estimated budget for ${days} days in ${destination}:</strong></p>
            <ul>
                <li>Hotel: ₹${hotelCost.toLocaleString()}</li>
                <li>Meals: ₹${mealsCost.toLocaleString()}</li>
                <li>Local transport + tickets: ₹${transportCost.toLocaleString()}</li>
                <li>Contingency & fees: ₹${contingency.toLocaleString()}</li>
            </ul>
            <p class="budget-total">Total estimate: <strong>₹${total.toLocaleString()}</strong></p>
            <p class="budget-note">Use this as a planning estimate. For exact fares, select your route and travel mode in the multi-modal panel.</p>
        </div>
    `;
}

async function validateFlightRoute(origin, destination) {
    if (airportModel?.readyPromise) {
        await airportModel.readyPromise;
    }

    const originPrediction = airportModel.predict(origin);
    const destinationPrediction = airportModel.predict(destination);

    if (originPrediction.hasAirport === false || destinationPrediction.hasAirport === false) {
        return {
            valid: false,
            message: 'there is no service selected Transportation .becoz the selecting city has no airport'
        };
    }

    return { valid: true };
}

async function calculateMultiModalEstimate() {
    const origin = document.getElementById('origin-multi')?.value.trim();
    const destination = document.getElementById('destination-multi')?.value.trim();
    const routeType = document.getElementById('multi-modal-mode')?.value || 'flight';
    const days = Number(document.getElementById('multi-modal-days')?.value || 1);

    if (!origin || !destination) {
        document.getElementById('multi-modal-result').innerHTML = '<p class="error-text">Enter both a start and a destination in the route planner to calculate real ticket pricing.</p>';
        return;
    }

    if (routeType === 'flight') {
        const validation = await validateFlightRoute(origin, destination);
        if (!validation.valid) {
            document.getElementById('multi-modal-result').innerHTML = `<p class="error-text">${validation.message}</p>`;
            return;
        }
    }

    let distanceKm = lastRouteDistanceKm;
    if (!distanceKm) {
        try {
            distanceKm = await estimateRouteDistance(origin, destination);
            lastRouteDistanceKm = distanceKm;
        } catch (error) {
            document.getElementById('multi-modal-result').innerHTML = `<p class="error-text">${error.message}</p>`;
            return;
        }
    }

    const rates = {
        flight: 4.5,
        train: 1.1,
        bus: 0.65,
        car: 3.2,
    };
    const baseRate = rates[routeType] || 1.1;
    const ticketPrice = Math.round(distanceKm * baseRate + 1200);
    const localConnection = Math.round(days * 450);

    document.getElementById('multi-modal-result').innerHTML = `
        <div class="multi-modal-summary">
            <p><strong>${routeType.charAt(0).toUpperCase() + routeType.slice(1)} route estimate</strong></p>
            <p>From <strong>${origin}</strong> to <strong>${destination}</strong> over approximately <strong>${distanceKm.toFixed(1)} km</strong>.</p>
            <ul>
                <li>Estimated ticket fare: ₹${ticketPrice.toLocaleString()}</li>
                <li>Local transfers & station/airport transit: ₹${localConnection.toLocaleString()}</li>
            </ul>
            <p class="budget-total">Total travel route estimate: <strong>₹${(ticketPrice + localConnection).toLocaleString()}</strong></p>
            <p class="budget-note">This estimate includes fare and first/last-mile transport for the selected route type.</p>
        </div>
    `;
}

function showFeatureDetail(feature) {
    const detailPanel = document.getElementById('feature-detail');
    const title = document.getElementById('feature-detail-title');
    const summary = document.getElementById('feature-detail-summary');
    const content = document.getElementById('feature-detail-content');

    if (!detailPanel || !title || !content || !summary) return;

    const details = {
        'google-maps': {
            title: 'Google Maps route planning',
            summary: 'Plan and preview routes directly on this page without opening another page.',
            content: `
                <ol>
                    <li><strong>Enter your starting point and destination.</strong> Use the route planner above.</li>
                    <li><strong>Click Find Route.</strong> The route appears on the map with distance and travel time.</li>
                    <li><strong>Review your path.</strong> Use the route information to choose the best travel mode and departure time.</li>
                    <li><strong>Combine with the itinerary.</strong> Use the main planner to build daily details around this route.</li>
                </ol>
                <p>If you want a more accurate route estimate, try the multi-modal card after selecting your route and travel mode.</p>
            `,
        },
        'budget-control': {
            title: 'Budget Control planning',
            summary: 'Calculate your trip budget for specific days and transport preferences.',
            content: `
                <div class="feature-widget">
                    <div class="field">
                        <label for="budget-days">Trip days</label>
                        <input id="budget-days" type="number" min="1" max="10" value="3">
                    </div>
                    <div class="field">
                        <label for="budget-plan">Travel style</label>
                        <select id="budget-plan">
                            <option value="budget">Budget</option>
                            <option value="moderate" selected>Moderate</option>
                            <option value="luxury">Luxury</option>
                        </select>
                    </div>
                    <div class="field">
                        <label for="budget-transport">Primary transport</label>
                        <select id="budget-transport">
                            <option value="any">Any</option>
                            <option value="flight">Flight</option>
                            <option value="train">Train</option>
                            <option value="bus">Bus</option>
                            <option value="car">Car</option>
                        </select>
                    </div>
                    <button type="button" class="submit-btn" onclick="calculateBudgetEstimate()">Estimate Budget</button>
                    <div id="budget-result" class="feature-result"></div>
                </div>
            `,
        },
        'multi-modal': {
            title: 'Multi-Modal route pricing',
            summary: 'Compare flight, train, bus, and car route pricing for your selected path.',
            content: `
                <div class="feature-widget">
                    <div class="field">
                        <label for="multi-modal-mode">Route type</label>
                        <select id="multi-modal-mode">
                            <option value="flight">Flight</option>
                            <option value="train" selected>Train</option>
                            <option value="bus">Bus</option>
                            <option value="car">Car rental</option>
                        </select>
                    </div>
                    <div class="field">
                        <label for="multi-modal-days">Travel days</label>
                        <input id="multi-modal-days" type="number" min="1" max="10" value="1">
                    </div>
                    <p class="feature-note">Use the route planner above to set origin and destination first.</p>
                    <button type="button" class="submit-btn" onclick="calculateMultiModalEstimate()">Calculate Route Cost</button>
                    <div id="multi-modal-result" class="feature-result"></div>
                </div>
            `,
        },
    };

    if (feature === 'budget-control') {
        showBudgetPage();
        return;
    }
    if (feature === 'google-maps') {
        showGoogleMapsPage();
        return;
    }
    if (feature === 'multi-modal') {
        showMultiModalPage();
        return;
    }

    const selected = details[feature] || details['google-maps'];
    title.textContent = selected.title;
    summary.textContent = selected.summary;
    content.innerHTML = selected.content;
    detailPanel.classList.remove('hidden');
    detailPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function showGoogleMapsPage() {
    landingPage.classList.add('hidden');
    formPage.classList.add('hidden');
    loginPage.classList.add('hidden');
    if (budgetPage) {
        budgetPage.classList.add('hidden');
    }
    if (multiModalPage) {
        multiModalPage.classList.add('hidden');
    }
    if (googleMapsPage) {
        googleMapsPage.classList.remove('hidden');
    }
    setTimeout(() => initMap(), 200);
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function hideGoogleMapsPage() {
    if (googleMapsPage) {
        googleMapsPage.classList.add('hidden');
    }
    landingPage.classList.remove('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showMultiModalPage() {
    landingPage.classList.add('hidden');
    formPage.classList.add('hidden');
    loginPage.classList.add('hidden');
    if (budgetPage) {
        budgetPage.classList.add('hidden');
    }
    if (googleMapsPage) {
        googleMapsPage.classList.add('hidden');
    }
    if (multiModalPage) {
        multiModalPage.classList.remove('hidden');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function hideMultiModalPage() {
    if (multiModalPage) {
        multiModalPage.classList.add('hidden');
    }
    landingPage.classList.remove('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showBudgetPage() {
    landingPage.classList.add('hidden');
    formPage.classList.add('hidden');
    loginPage.classList.add('hidden');
    if (googleMapsPage) {
        googleMapsPage.classList.add('hidden');
    }
    if (multiModalPage) {
        multiModalPage.classList.add('hidden');
    }
    if (budgetPage) {
        budgetPage.classList.remove('hidden');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function hideBudgetPage() {
    if (budgetPage) {
        budgetPage.classList.add('hidden');
    }
    landingPage.classList.remove('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function hideFeatureDetail() {
    const detailPanel = document.getElementById('feature-detail');
    if (detailPanel) {
        detailPanel.classList.add('hidden');
    }
}

function showForm() {
    landingPage.classList.add('hidden');
    formPage.classList.remove('hidden');
    loginPage.classList.add('hidden');
    if (googleMapsPage) googleMapsPage.classList.add('hidden');
    if (budgetPage) budgetPage.classList.add('hidden');
    if (multiModalPage) multiModalPage.classList.add('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    setTimeout(() => {
        initMap();
    }, 200);
}

function hideForm() {
    formPage.classList.add('hidden');
    landingPage.classList.remove('hidden');
    resultCard.classList.remove('visible');
}

function showLogin() {
    landingPage.classList.add('hidden');
    formPage.classList.add('hidden');
    loginPage.classList.remove('hidden');
    if (googleMapsPage) googleMapsPage.classList.add('hidden');
    if (budgetPage) budgetPage.classList.add('hidden');
    if (multiModalPage) multiModalPage.classList.add('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function hideLogin() {
    loginPage.classList.add('hidden');
    landingPage.classList.remove('hidden');
    loginStatus.classList.remove('visible');
}

async function validateAirportSelection() {
    const destination = document.getElementById('destination')?.value.trim();
    const transport = document.getElementById('transport')?.value;

    if (transport !== 'flight') {
        if (formStatus.textContent === 'there is no service selected Transportation .becoz the selecting city has no airport') {
            formStatus.textContent = '';
            formStatus.classList.remove('visible');
        }
        return true;
    }

    if (airportModel?.readyPromise) {
        await airportModel.readyPromise;
    }

    const prediction = airportModel.predict(destination);
    if (prediction.hasAirport === false) {
        formStatus.textContent = 'there is no service selected Transportation .becoz the selecting city has no airport';
        formStatus.classList.add('visible');
        return false;
    }

    if (formStatus.textContent === 'there is no service selected Transportation .becoz the selecting city has no airport') {
        formStatus.textContent = '';
        formStatus.classList.remove('visible');
    }

    return true;
}

async function submitForm(event) {
    event.preventDefault();

    const destination = document.getElementById('destination').value.trim();
    const days = document.getElementById('days').value;
    const transport = document.getElementById('transport').value;
    const budget = document.getElementById('budget').value;

    if (!destination) {
        formStatus.textContent = 'Please enter a destination to continue.';
        formStatus.classList.add('visible');
        return;
    }

    if (!await validateAirportSelection()) {
        return;
    }

    formStatus.textContent = 'Generating your smart route with Gemini AI...';
    formStatus.classList.add('visible');
    resultCard.classList.remove('visible');
    resultText.textContent = '';

    try {
        const response = await fetch('/generate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ destination, days, transport, budget }),
        });
        const data = await response.json();

        if (!response.ok) {
            if (response.status === 401) {
                formStatus.textContent = 'Please sign in to generate itineraries.';
                showLogin();
                return;
            }
            formStatus.textContent = data.error || 'Unable to generate itinerary.';
            return;
        }

        formStatus.textContent = 'TripBuddy has prepared your smart route plan!';
        resultText.innerHTML = data.itinerary;
        resultCard.classList.add('visible');
    } catch (error) {
        console.error('generate error', error);
        formStatus.textContent = 'Network error. Please try again later.';
    }
}

async function selectDestination(destination) {
    showForm();
    const destinationInput = document.getElementById('destination');
    const daysInput = document.getElementById('days');
    if (destinationInput) destinationInput.value = destination;
    if (daysInput) daysInput.value = 5;
    const valid = await validateAirportSelection();
    if (valid) {
        formStatus.textContent = `Selected ${destination}. Ready to build a 5-day itinerary.`;
        formStatus.classList.add('visible');
    }
}

function copyItinerary() {
    const itinerary = resultText.innerText || resultText.textContent;
    if (!itinerary) {
        formStatus.textContent = 'No itinerary available to copy yet.';
        formStatus.classList.add('visible');
        return;
    }

    navigator.clipboard.writeText(itinerary).then(() => {
        formStatus.textContent = 'Itinerary copied to clipboard!';
        formStatus.classList.add('visible');
    }).catch(() => {
        formStatus.textContent = 'Copy failed. Please copy manually from the itinerary box.';
        formStatus.classList.add('visible');
    });
}

function saveTrip() {
    const destination = document.getElementById('destination')?.value.trim();
    const days = document.getElementById('days')?.value;
    const itinerary = resultText.innerHTML;

    if (!destination || !itinerary) {
        formStatus.textContent = 'Generate an itinerary first before saving.';
        formStatus.classList.add('visible');
        return;
    }

    const savedPlans = JSON.parse(localStorage.getItem('tripBuddySavedPlans') || '[]');
    savedPlans.unshift({
        id: Date.now(),
        destination,
        days,
        itinerary,
        savedAt: new Date().toLocaleString(),
    });

    localStorage.setItem('tripBuddySavedPlans', JSON.stringify(savedPlans.slice(0, 8)));
    renderSavedTrips();
    formStatus.textContent = 'Saved your itinerary locally. View it in the saved trips section.';
    formStatus.classList.add('visible');
}

function renderSavedTrips() {
    const savedTripsContainer = document.getElementById('saved-trip-list');
    const savedTripsSection = document.getElementById('saved-trips');
    const savedPlans = JSON.parse(localStorage.getItem('tripBuddySavedPlans') || '[]');

    if (!savedTripsContainer || !savedTripsSection) return;

    if (savedPlans.length === 0) {
        savedTripsSection.classList.add('hidden');
        savedTripsContainer.innerHTML = '';
        return;
    }

    savedTripsSection.classList.remove('hidden');
    savedTripsContainer.innerHTML = '';

    savedPlans.forEach(plan => {
        const card = document.createElement('div');
        card.className = 'saved-trip';
        card.innerHTML = `
            <div class="saved-trip-meta">
                <strong>${plan.destination}</strong> · ${plan.days} days
                <div class="saved-trip-date">Saved ${plan.savedAt}</div>
            </div>
            <div class="saved-trip-buttons">
                <button type="button" class="secondary-btn" data-action="load" data-id="${plan.id}">Load</button>
                <button type="button" class="secondary-btn" data-action="delete" data-id="${plan.id}">Delete</button>
            </div>
        `;
        savedTripsContainer.appendChild(card);
    });

    savedTripsContainer.querySelectorAll('button[data-action="load"]').forEach(button => {
        button.addEventListener('click', () => loadSavedTrip(button.dataset.id));
    });

    savedTripsContainer.querySelectorAll('button[data-action="delete"]').forEach(button => {
        button.addEventListener('click', () => removeSavedTrip(button.dataset.id));
    });
}

function loadSavedTrip(entryId) {
    const savedPlans = JSON.parse(localStorage.getItem('tripBuddySavedPlans') || '[]');
    const selectedPlan = savedPlans.find(plan => String(plan.id) === String(entryId));
    if (!selectedPlan) return;

    showForm();
    document.getElementById('destination').value = selectedPlan.destination;
    document.getElementById('days').value = selectedPlan.days;
    resultText.innerHTML = selectedPlan.itinerary;
    resultCard.classList.add('visible');
    formStatus.textContent = `Loaded saved plan for ${selectedPlan.destination}.`; 
    formStatus.classList.add('visible');
}

function removeSavedTrip(entryId) {
    const savedPlans = JSON.parse(localStorage.getItem('tripBuddySavedPlans') || '[]');
    const updatedPlans = savedPlans.filter(plan => String(plan.id) !== String(entryId));
    localStorage.setItem('tripBuddySavedPlans', JSON.stringify(updatedPlans));
    renderSavedTrips();
    formStatus.textContent = 'Removed saved trip.';
    formStatus.classList.add('visible');
}

function resetForm() {
    document.getElementById('trip-form').reset();
    document.getElementById('days').value = 5;
    resultCard.classList.remove('visible');
    formStatus.textContent = 'Form reset. Start a new itinerary anytime.';
    formStatus.classList.add('visible');
}

async function submitLogin(event) {
    event.preventDefault();
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;
    const isSignup = document.getElementById('login-title').textContent === 'Create Account';

    if (!username || !password) {
        loginStatus.textContent = 'Please enter both username and password.';
        loginStatus.classList.add('visible');
        return;
    }

    loginStatus.textContent = isSignup ? 'Creating your account...' : 'Signing you in...';
    loginStatus.classList.add('visible');

    try {
        const endpoint = isSignup ? '/signup' : '/login';
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password }),
        });
        const data = await response.json();

        if (!response.ok) {
            loginStatus.textContent = data.error || 'Authentication failed.';
            return;
        }

        loginStatus.textContent = data.message;
        updateLoginState(data.username);
        setTimeout(hideLogin, 1500);
    } catch (error) {
        console.error('login error', error);
        loginStatus.textContent = 'Network error. Please try again later.';
    }
}

function updateLoginState(username) {
    const navActions = document.querySelector('.nav-actions');
    if (!navActions) return;
    navActions.innerHTML = `
        <span class="login-welcome">Welcome, ${username}!</span>
        <button type="button" class="secondary-btn" onclick="logout()">Logout</button>
    `;
}

async function logout() {
    try {
        await fetch('/logout');
    } catch (error) {
        console.error('logout error', error);
    }
    window.location.reload();
}

function toggleSignup() {
    const isSignup = document.getElementById('login-title').textContent === 'Create Account';
    setLoginMode(isSignup ? 'login' : 'signup');
}

function setLoginMode(mode) {
    const title = document.getElementById('login-title');
    const subtitle = document.getElementById('login-subtitle');
    const submitBtn = document.getElementById('login-submit-btn');
    const signupLink = document.getElementById('signup-link');

    if (!title || !subtitle || !submitBtn || !signupLink) return;

    if (mode === 'signup') {
        title.textContent = 'Create Account';
        subtitle.textContent = 'Join TripBuddy to save your trips and preferences.';
        submitBtn.textContent = 'Sign Up';
        signupLink.textContent = 'Already have an account? Sign in';
    } else {
        title.textContent = 'Welcome Back';
        subtitle.textContent = 'Sign in to access your saved trips and preferences.';
        submitBtn.textContent = 'Sign In';
        signupLink.textContent = "Don't have an account? Sign up";
    }
}

document.addEventListener('DOMContentLoaded', () => {
    setLoginMode('login');
    renderSavedTrips();

    document.querySelectorAll('.route-btn').forEach(button => {
        button.addEventListener('click', calculateRoute);
    });

    document.querySelectorAll('.feature-card').forEach(card => {
        card.addEventListener('click', event => {
            event.preventDefault();
            showFeatureDetail(card.dataset.feature);
        });
    });

    document.getElementById('save-trip-btn')?.addEventListener('click', saveTrip);
    document.getElementById('copy-trip-btn')?.addEventListener('click', copyItinerary);
    document.getElementById('reset-trip-btn')?.addEventListener('click', resetForm);

    document.getElementById('transport')?.addEventListener('change', () => validateAirportSelection());
    document.getElementById('destination')?.addEventListener('change', () => validateAirportSelection());
});

document.getElementById('trip-form')?.addEventListener('submit', submitForm);
document.getElementById('login-form')?.addEventListener('submit', submitLogin);
document.getElementById('go-back')?.addEventListener('click', hideForm);

window.showForm = showForm;
window.hideForm = hideForm;
window.showLogin = showLogin;
window.hideLogin = hideLogin;
window.toggleSignup = toggleSignup;
window.showBudgetPage = showBudgetPage;
window.hideBudgetPage = hideBudgetPage;
window.showGoogleMapsPage = showGoogleMapsPage;
window.hideGoogleMapsPage = hideGoogleMapsPage;
window.showMultiModalPage = showMultiModalPage;
window.hideMultiModalPage = hideMultiModalPage;
window.calculateRoute = calculateRoute;
window.logout = logout;
window.selectDestination = selectDestination;
