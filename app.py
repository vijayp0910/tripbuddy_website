import os
import json
import requests
from flask import Flask, render_template, request, jsonify, redirect, url_for, flash
from flask_login import LoginManager, UserMixin, login_user, login_required, logout_user, current_user
from werkzeug.security import generate_password_hash, check_password_hash

app = Flask(__name__, static_folder="static", template_folder="templates")
app.secret_key = os.environ.get("SECRET_KEY", "dev-secret-key-change-in-production")

login_manager = LoginManager()
login_manager.init_app(app)
setattr(login_manager, "login_view", "login")

GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY")
GEMINI_API_URL = os.environ.get(
    "GEMINI_API_URL",
    "https://generativelanguage.googleapis.com/v1beta/models/text-bison-001:generateText"
)

# Simple user storage (in production, use a database)
USERS_FILE = 'users.json'

def load_users():
    if os.path.exists(USERS_FILE):
        with open(USERS_FILE, 'r') as f:
            return json.load(f)
    return {}

def save_users(users):
    with open(USERS_FILE, 'w') as f:
        json.dump(users, f)

class User(UserMixin):
    def __init__(self, id, username, password_hash):
        self.id = id
        self.username = username
        self.password_hash = password_hash

@login_manager.user_loader
def load_user(user_id):
    users = load_users()
    user_data = users.get(user_id)
    if user_data:
        return User(user_id, user_data['username'], user_data['password_hash'])
    return None


def normalize_gemini_url(url: str) -> str:
    if "/v1beta2/" in url:
        url = url.replace("/v1beta2/", "/v1beta/")
    if url.endswith("/"):
        url = url[:-1]
    return url


def local_itinerary(destination: str, days: int) -> str:
    destination_lower = destination.strip().lower()

    def build_itinerary(intro: str, day_entries, summary: str) -> str:
        selected_days = max(1, min(days, len(day_entries)))
        sections = [
            '<div class="itinerary-section">',
            f'<p class="itinerary-intro">{intro}</p>'
        ]
        sections.extend(day_entries[:selected_days])
        sections.append(f'<p class="itinerary-summary">{summary}</p>')
        sections.append('</div>')
        return ''.join(sections)

    if 'pune' in destination_lower:
        intro = f"TripBuddy Pune itinerary for a {days}-day getaway in Pune, India."
        day_entries = [
            """
            <h4>Day 1: Arrive and settle into Pune</h4>
            <p>Check into one of Pune's top hotels, such as JW Marriott, Conrad Pune, or Hyatt Regency.</p>
            <ul class="hotel-list">
                <li>Relax in luxury with rooftop pools, wellness amenities, and excellent dining.</li>
                <li>Stay near Koregaon Park, Viman Nagar, or Shivaji Nagar for easy access to attractions.</li>
            </ul>
            <p>Start with a calming evening at a local café and a traditional Maharashtrian dinner.</p>
            """,
            """
            <h4>Day 2: Heritage forts and palace visits</h4>
            <p>Visit Shaniwar Wada, Aga Khan Palace, and the Tribal Research Centre for Pune history.</p>
            <div class="landmark">
                <img src="/static/images/shaniwar_wada.jpg" alt="Shaniwar Wada" />
                <h5>Shaniwar Wada</h5>
                <p>Explore the Peshwa-era fort and its grand gates, gardens, and stories of Pune royalty.</p>
            </div>
            <div class="landmark">
                <img src="/static/images/aga_khan_palace.jpg" alt="Aga Khan Palace" />
                <h5>Aga Khan Palace</h5>
                <p>A peaceful memorial with rich history, lush grounds, and ties to India's independence movement.</p>
            </div>
            <div class="landmark">
                <img src="/static/images/sinhagad_fort.jpg" alt="Sinhagad Fort" />
                <h5>Sinhagad Fort</h5>
                <p>A scenic hilltop fort offering trekking, panoramic views, and a taste of local cuisine at the summit.</p>
            </div>
            """,
            """
            <h4>Day 3: Hills, temples, and museums</h4>
            <p>Continue with Parvati Hill, Pataleshwar Cave Temple, and the Raja Dinkar Kelkar Museum.</p>
            <div class="landmark">
                <img src="/static/images/parvati_hill.jpg" alt="Parvati Hill" />
                <h5>Parvati Hill Temples</h5>
                <p>A serene hill temple complex with panoramic city views and peaceful walking paths.</p>
            </div>
            <div class="landmark">
                <img src="/static/images/pataleshwar_cave.jpg" alt="Pataleshwar Cave Temple" />
                <h5>Pataleshwar Cave Temple</h5>
                <p>An 8th-century rock-cut Shiva temple set in a quiet park near the city center.</p>
            </div>
            """,
            """
            <h4>Day 4: Food, shopping and local markets</h4>
            <p>Explore Pune's vibrant street food scene, cafés, and shopping neighborhoods.</p>
            <ul class="experience-list">
                <li>Stroll through FC Road and enjoy local dishes like misal pav, vada pav, and pav bhaji.</li>
                <li>Visit Koregaon Park cafes for a modern dining experience and boutique shopping.</li>
                <li>Relax with a sunset walk at Bund Garden and a boat ride on the lake.</li>
            </ul>
            """,
            """
            <h4>Day 5: Cultural centers and modern Pune</h4>
            <p>Visit the National War Museum, Pataleshwar rock shrine, and the historic Shreemant Dagdusheth Halwai Ganpati temple.</p>
            <ul class="experience-list">
                <li>Enjoy a gallery visit at the Pune Okayama Friendship Garden.</li>
                <li>Take a guided walk through the Pune University campus and surrounding heritage neighborhoods.</li>
            </ul>
            """,
            """
            <h4>Day 6: Day trip to Lavasa or Mulshi</h4>
            <p>Choose a scenic day trip to nearby hill stations and lakes.</p>
            <ul class="experience-list">
                <li>Relax by Mulshi Lake, hike waterfalls, and explore lakeside cafés.</li>
                <li>Visit the planned hill city of Lavasa for dining, boating, and panoramic viewpoints.</li>
            </ul>
            """,
            """
            <h4>Day 7: Creative Pune and evening entertainment</h4>
            <p>Discover Pune's creative neighborhoods, art spaces, and theater scene.</p>
            <ul class="experience-list">
                <li>Visit local art galleries and craft stores in Koregaon Park.</li>
                <li>Catch a live music performance, play, or cultural event at the Pune Cultural Center.</li>
            </ul>
            """,
            """
            <h4>Day 8: Wellness and riverside walks</h4>
            <p>Take time for wellness with spa treatments and a peaceful nature walk.</p>
            <ul class="experience-list">
                <li>Visit Osho International Meditation Resort or a luxury spa for a relaxing retreat.</li>
                <li>Walk along the Mula-Mutha Riverfront and visit nearby markets.</li>
            </ul>
            """,
            """
            <h4>Day 9: Heritage markets and local craft</h4>
            <p>Shop for silk sarees, incense, handicrafts, and traditional jewelry in Pune markets.</p>
            <ul class="experience-list">
                <li>Visit Laxmi Road, Tulshibaug, and the nearby handloom shops.</li>
                <li>Sample street snacks and enjoy the city's vibrant market energy.</li>
            </ul>
            """,
            """
            <h4>Day 10: Departure planning and final recommendations</h4>
            <p>Wrap up your Pune itinerary with a calm morning, local brunch, and departure logistics.</p>
            <ul class="experience-list">
                <li>Confirm transport to the airport or railway station.</li>
                <li>Pick up last-minute souvenirs and enjoy a final regional meal.</li>
            </ul>
            """
        ]
        return build_itinerary(intro, day_entries, "Use local transportation apps, pre-book tickets for popular attractions, and enjoy Pune's mix of heritage and modern city life.")

    elif 'mumbai' in destination_lower or 'bombay' in destination_lower:
        intro = f"TripBuddy Mumbai itinerary for a {days}-day getaway in Mumbai, India."
        day_entries = [
            """
            <h4>Day 1: Arrival and South Mumbai immersion</h4>
            <p>Check into iconic hotels such as The Taj Mahal Palace or The Oberoi Mumbai.</p>
            <ul class="hotel-list">
                <li>Stay close to Colaba and Marine Drive for easy sightseeing.</li>
                <li>Enjoy a waterfront dinner and an evening walk on Marine Drive.</li>
            </ul>
            """,
            """
            <h4>Day 2: Gateway of India and Elephanta Caves</h4>
            <div class="landmark">
                <img src="/static/images/gateway_of_india.jpg" alt="Gateway of India" />
                <h5>Gateway of India</h5>
                <p>Start your day at Mumbai's most iconic monument before boarding the ferry.</p>
            </div>
            <div class="landmark">
                <img src="/static/images/elephanta_caves.jpg" alt="Elephanta Caves" />
                <h5>Elephanta Caves</h5>
                <p>Explore ancient rock-cut temples and shore-side views on a scenic ferry ride.</p>
            </div>
            """,
            """
            <h4>Day 3: Cultural history and heritage walks</h4>
            <p>Visit Chhatrapati Shivaji Terminus, Crawford Market and the nearby museum district.</p>
            <ul class="experience-list">
                <li>See Victorian Gothic architecture and enjoy street food in historic Colaba.</li>
                <li>Visit the Dr. Bhau Daji Lad Museum and Mani Bhavan Gandhi Museum.</li>
            </ul>
            """,
            """
            <h4>Day 4: Marine Drive, Chowpatty, and Malabar Hill</h4>
            <p>Experience Mumbai's seaside charm with an evening on Marine Drive and Chowpatty beach.</p>
            <ul class="experience-list">
                <li>Visit the Hanging Gardens and Kamala Nehru Park for sunset views.</li>
                <li>Enjoy local snacks like bhelpuri and pav bhaji along the promenade.</li>
            </ul>
            """,
            """
            <h4>Day 5: Bandra and Bollywood</h4>
            <p>Discover the creative energy of Bandra and a behind-the-scenes Bollywood experience.</p>
            <ul class="experience-list">
                <li>Walk Bandstand Promenade and spot street art in the lanes of Bandra.</li>
                <li>Take a guided Bollywood film studio tour or visit a movie set.</li>
            </ul>
            """,
            """
            <h4>Day 6: Market shopping and local cuisine</h4>
            <p>Shop at Linking Road and Colaba Causeway, then taste Mumbai's diverse street food.</p>
            <ul class="experience-list">
                <li>Pick up fashion, souvenirs, and handmade goods at local markets.</li>
                <li>Try signature dishes like vada pav, sandwichwala sandwiches, and sea food thalis.</li>
            </ul>
            """,
            """
            <h4>Day 7: Day excursion to Lonavala or Alibaug</h4>
            <p>Escape the city with a day trip to nearby hill stations or coastal towns.</p>
            <ul class="experience-list">
                <li>Visit Lonavala for lakes, forts, and chikki sweets.</li>
                <li>Choose Alibaug for beaches, forts, and seaside resorts.</li>
            </ul>
            """,
            """
            <h4>Day 8: Spiritual and heritage sites</h4>
            <p>Visit Siddhivinayak Temple, Haji Ali Dargah, and Jijamata Udyan.</p>
            <ul class="experience-list">
                <li>Experience Mumbai's spiritual diversity and historic landmarks.</li>
                <li>Enjoy a quiet evening with a garden walk or relaxing tea by the sea.</li>
            </ul>
            """,
            """
            <h4>Day 9: Luxury dining and rooftop views</h4>
            <p>Reserve a rooftop dinner, visit luxury hotels, and enjoy evening city lights.</p>
            <ul class="experience-list">
                <li>Dine at a seaside restaurant in Juhu or a rooftop bar in Lower Parel.</li>
                <li>Experience fine dining with local seafood and fusion Indian cuisine.</li>
            </ul>
            """,
            """
            <h4>Day 10: Departure planning and Mumbai travel tips</h4>
            <p>Wrap up your Mumbai trip with efficient airport or station transfer plans.</p>
            <ul class="experience-list">
                <li>Plan extra time for traffic and book airport transfer in advance.</li>
                <li>Recall your favorite experiences and bring back local souvenirs like spices or sweets.</li>
            </ul>
            """
        ]
        return build_itinerary(intro, day_entries, "Use Mumbai's local trains and taxis, avoid peak traffic hours, and book popular attractions in advance.")

    elif 'mysuru' in destination_lower or 'mysore' in destination_lower:
        intro = f"TripBuddy Mysuru itinerary for a {days}-day getaway in Mysuru, Karnataka, India."
        day_entries = [
            """
            <h4>Day 1: Arrive and experience palace life</h4>
            <p>Check into heritage hotels such as Lalitha Mahal Palace or Radisson Blu Plaza.</p>
            <ul class="hotel-list">
                <li>Enjoy royal architecture, traditional service, and elegant gardens.</li>
            </ul>
            <p>Visit visible landmarks and end the day with the illuminated palace light show.</p>
            """,
            """
            <h4>Day 2: Majesty and gardens</h4>
            <p>Explore Mysore Palace, Jaganmohan Palace, and Brindavan Gardens.</p>
            <div class="landmark">
                <img src="/static/images/mysore_palace.jpg" alt="Mysore Palace" />
                <h5>Mysore Palace</h5>
                <p>A lavish palace with magnificent halls, frescoes, and royal history.</p>
            </div>
            <div class="landmark">
                <img src="/static/images/brindavan_gardens.jpg" alt="Brindavan Gardens" />
                <h5>Brindavan Gardens</h5>
                <p>Enjoy illuminated fountains, boat rides, and well-manicured terraces.</p>
            </div>
            """,
            """
            <h4>Day 3: Temples and hilltop views</h4>
            <div class="landmark">
                <img src="/static/images/chamundi_hill.jpg" alt="Chamundi Hill" />
                <h5>Chamundi Hill</h5>
                <p>Visit Chamundeshwari Temple and enjoy sweeping views of Mysuru.</p>
            </div>
            <div class="landmark">
                <img src="/static/images/st_philomena_church.jpg" alt="St. Philomena's Church" />
                <h5>St. Philomena's Church</h5>
                <p>Marvel at the Gothic cathedral and tranquil atmosphere.</p>
            </div>
            """,
            """
            <h4>Day 4: Zoo, lake and conservation</h4>
            <p>Visit Mysore Zoo, Karanji Lake, and the zoo's botanical gardens.</p>
            """,
            """
            <h4>Day 5: Shopping and local markets</h4>
            <p>Shop for Mysore silk, sandalwood, incense, and handicrafts at Devaraja Market.</p>
            """,
            """
            <h4>Day 6: Museums and cultural learning</h4>
            <p>Explore the Regional Museum of Natural History and the Folk Lore Museum.</p>
            """,
            """
            <h4>Day 7: Day trip to Srirangapatna and Ranganathittu</h4>
            <p>Visit historic temples, the island fortress, and a bird sanctuary nearby.</p>
            """,
            """
            <h4>Day 8: Tea estates and countryside</h4>
            <p>Discover nearby sugarcane villages, local farms, and scenic countryside views.</p>
            """,
            """
            <h4>Day 9: Relaxation and wellness</h4>
            <p>Enjoy a relaxed day with yoga, Ayurvedic spa treatments, and traditional Mysore cuisine.</p>
            """,
            """
            <h4>Day 10: Departure and final reflections</h4>
            <p>Prepare for travel with a calm morning, last-minute shopping, and departure logistics.</p>
            """
        ]
        return build_itinerary(intro, day_entries, "Use local auto-rickshaws and taxis, book popular monuments early, and savor Mysore's royal cuisine.")

    elif 'ooty' in destination_lower or 'udhagamandalam' in destination_lower:
        intro = f"TripBuddy Ooty itinerary for a {days}-day getaway in Ooty, Tamil Nadu, India."
        day_entries = [
            """
            <h4>Day 1: Arrive and relax by Ooty Lake</h4>
            <p>Check into lakeview stays such as Sinclair's Bungalow, Hotel Lakeview, or Fortune Resort Sullivan Court.</p>
            <ul class="hotel-list">
                <li>Enjoy cool climate, mountain views, and tranquil gardens.</li>
            </ul>
            <p>Take a boat ride on Ooty Lake and stroll the lakeside promenade.</p>
            """,
            """
            <h4>Day 2: Botanical Gardens and Rose Garden</h4>
            <div class="landmark">
                <img src="/static/images/botanical_gardens.jpg" alt="Botanical Gardens" />
                <h5>Government Botanical Gardens</h5>
                <p>Explore exotic plants, flowerbeds, and themed garden sections.</p>
            </div>
            <div class="landmark">
                <img src="/static/images/rose_garden.jpg" alt="Rose Garden" />
                <h5>Rose Garden</h5>
                <p>Wander through thousands of rose varieties and enjoy tranquil views.</p>
            </div>
            """,
            """
            <h4>Day 3: Doddabetta and Nilgiri Mountain Railway</h4>
            <div class="landmark">
                <img src="/static/images/doddabetta_peak.jpg" alt="Doddabetta Peak" />
                <h5>Doddabetta Peak</h5>
                <p>Reach the highest peak in the Nilgiri Hills for panoramic views and a telescope deck.</p>
            </div>
            <div class="landmark">
                <img src="/static/images/nilgiri_mountain_railway.jpg" alt="Nilgiri Mountain Railway" />
                <h5>Nilgiri Mountain Railway</h5>
                <p>Ride the historic toy train through tea estates and misty mountain scenery.</p>
            </div>
            """,
            """
            <h4>Day 4: Tea plantations and farm visits</h4>
            <p>Visit a tea estate, tour the processing unit, and sample fresh Nilgiri tea.</p>
            """,
            """
            <h4>Day 5: Emerald Lake and Needle Rock Viewpoint</h4>
            <p>Enjoy a scenic day trip with lakeside views and dramatic viewpoints.</p>
            """,
            """
            <h4>Day 6: Coonoor and Sim's Park</h4>
            <p>Take a day trip to nearby Coonoor, visiting Sim's Park, Dolphin's Nose, and local tea shops.</p>
            """,
            """
            <h4>Day 7: Local markets and culture</h4>
            <p>Shop for handcrafted souvenirs, fresh produce, and handmade chocolates in Ooty town.</p>
            """,
            """
            <h4>Day 8: Wildlife and nature safari</h4>
            <p>Enjoy a morning wildlife safari or nature walk near Mudumalai or Bandipur.</p>
            """,
            """
            <h4>Day 9: Waterfalls and high-altitude trails</h4>
            <p>Visit Pykara waterfalls, Avalanche Lake, or simple hillside trails for fresh air and scenery.</p>
            """,
            """
            <h4>Day 10: Departure and final scenic memories</h4>
            <p>Finish with a relaxed morning, last-minute shopping, and planning your route back home.</p>
            """
        ]
        return build_itinerary(intro, day_entries, "Plan transportation in advance, carry warm layers, and enjoy Ooty's pleasant mountain climate.")

    generic_entries = []
    for day_number in range(1, min(days, 10) + 1):
        generic_entries.append(
            f"<h4>Day {day_number}: Discover {destination.title()}</h4>"
            f"<p>Balance sightseeing, local cuisine, and well-paced travel so you can enjoy every day.</p>"
        )

    intro = f"TripBuddy local itinerary for {destination} on a {days}-day getaway."
    return build_itinerary(intro, generic_entries, "Use this plan to guide your trip and tailor each day with local transport, food, and experiences.")


def call_gemini_ai(destination: str, days: int, transport: str = "any", budget: str = "moderate") -> str:
    transport_guide = {
        "flight": "Focus on flight routes, airport transfers, and air travel logistics.",
        "train": "Emphasize train journeys, railway stations, scenic routes, and rail passes.",
        "bus": "Include bus routes, coach services, long-distance buses, and local transit.",
        "car": "Recommend car rentals, driving routes, parking, and road trip planning.",
        "mixed": "Suggest a combination of local transport, walking, biking, and public options.",
        "any": "Provide smart routing options combining multiple transportation modes for optimal travel."
    }

    budget_guide = {
        "budget": "Focus on cost-effective options, budget accommodations, street food, and free attractions.",
        "moderate": "Balance comfort and cost with mid-range hotels, local restaurants, and popular experiences.",
        "luxury": "Emphasize premium experiences, high-end accommodations, fine dining, and exclusive activities."
    }

    prompt = f"""
Create a comprehensive {days}-day travel itinerary for {destination} with smart routing guidance.

TRANSPORTATION FOCUS: {transport_guide.get(transport, transport_guide["any"])}
BUDGET LEVEL: {budget_guide.get(budget, budget_guide["moderate"])}

Please structure the itinerary to include:
1. **Transportation Planning**: Detailed routes using {transport} with estimated times, costs, and booking tips
2. **Daily Itinerary**: Day-by-day breakdown with activities, meals, and transportation between locations
3. **Smart Route Optimization**: Best paths between attractions, avoiding traffic/congestion
4. **Practical Information**: Local transport options, tickets, apps, and navigation tips
5. **Budget Breakdown**: Estimated costs for transportation, activities, and meals
6. **Local Insights**: Hidden gems, best times to visit, and authentic experiences

Format with clear sections, practical tips, and make it engaging and actionable.
"""

    payload = {
        "prompt": {"text": prompt},
        "temperature": 0.7,
        "candidateCount": 1,
        "maxOutputTokens": 800,
    }

    request_url = normalize_gemini_url(GEMINI_API_URL)
    headers = {"Content-Type": "application/json"}
    if GEMINI_API_KEY:
        if GEMINI_API_KEY.startswith("AIza"):
            separator = "&" if "?" in request_url else "?"
            request_url = f"{request_url}{separator}key={GEMINI_API_KEY}"
        else:
            headers["Authorization"] = f"Bearer {GEMINI_API_KEY}"

    response = requests.post(request_url, json=payload, headers=headers, timeout=25)
    response.raise_for_status()
    data = response.json()

    if isinstance(data, dict):
        if "candidates" in data and len(data["candidates"]) > 0:
            return data["candidates"][0].get("output", "Gemini returned an empty response.")
        if "output" in data:
            return data["output"]

    return str(data)


@app.route("/")
def home():
    return render_template("index.html")


@app.route("/generate", methods=["POST"])
def generate():
    payload = request.get_json() or {}
    destination = payload.get("destination", "").strip()
    days = payload.get("days")
    transport = payload.get("transport", "any")
    budget = payload.get("budget", "moderate")

    if not destination:
        return jsonify({"error": "Destination is required."}), 400

    try:
        if days is None:
            raise ValueError
        days = int(days)
        if days < 1 or days > 10:
            raise ValueError
    except (TypeError, ValueError):
        return jsonify({"error": "Days must be a number between 1 and 10."}), 400

    try:
        if GEMINI_API_KEY:
            itinerary = call_gemini_ai(destination, days, transport, budget)
        else:
            itinerary = local_itinerary(destination, days)
    except Exception as exc:
        itinerary = (
            "Gemini AI integration failed. Using local itinerary fallback.\n\n"
            + str(exc)
            + "\n\n"
            + local_itinerary(destination, days)
        )

    return jsonify({"itinerary": itinerary})


@app.route("/signup", methods=["POST"])
def signup():
    payload = request.get_json() or {}
    username = payload.get("username", "").strip()
    password = payload.get("password", "")

    if not username or not password:
        return jsonify({"error": "Username and password are required."}), 400

    if len(username) < 3:
        return jsonify({"error": "Username must be at least 3 characters."}), 400

    if len(password) < 6:
        return jsonify({"error": "Password must be at least 6 characters."}), 400

    users = load_users()
    if any(u['username'] == username for u in users.values()):
        return jsonify({"error": "Username already exists."}), 409

    user_id = str(len(users) + 1)
    password_hash = generate_password_hash(password)
    users[user_id] = {"username": username, "password_hash": password_hash}
    save_users(users)

    user = User(user_id, username, password_hash)
    login_user(user)

    return jsonify({"message": "Account created and logged in successfully!", "username": username})


@app.route("/login", methods=["POST"])
def login():
    payload = request.get_json() or {}
    username = payload.get("username", "").strip()
    password = payload.get("password", "")

    if not username or not password:
        return jsonify({"error": "Username and password are required."}), 400

    users = load_users()
    user_data = None
    user_id = None
    for uid, data in users.items():
        if data['username'] == username:
            user_data = data
            user_id = uid
            break

    if not user_data or not check_password_hash(user_data['password_hash'], password):
        return jsonify({"error": "Invalid username or password."}), 401

    user = User(user_id, username, user_data['password_hash'])
    login_user(user)

    return jsonify({"message": "Login successful!", "username": username})


@app.route("/logout")
@login_required
def logout():
    logout_user()
    return jsonify({"message": "Logged out successfully!"})


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
