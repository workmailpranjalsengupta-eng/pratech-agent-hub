import type { LeadSearch, Region } from "./types";

export type CountryConfig = {
  name: string;
  code: string;
  dial: string;
  region: Region;
  cities: string[];
};

export type CategorySelector = {
  key: string;
  value?: string;
  nameRegex?: string;
  requiresWebsite?: boolean;
};

export type Category = {
  id: string;
  label: string;
  selectors: CategorySelector[];
  services: { title: string; text: string }[];
};

const DEFAULT_SERVICES = [
  { title: "What we do", text: "Add your main service here in one or two clear lines." },
  { title: "Why customers choose us", text: "Share the one thing that makes your business different." },
  { title: "How to get started", text: "Tell visitors the next step: call, message or visit." },
];

const FOOD_SERVICES = [
  { title: "Dine-in favourites", text: "A simple place for everyday meals, family dinners and time with friends." },
  { title: "Takeaway & delivery", text: "Clear opening hours and easy ordering, so regulars know how to reach you." },
  { title: "Private events", text: "A short section for group bookings, celebrations and special evenings." },
];

const HEALTH_SERVICES = [
  { title: "General care", text: "Clear information about services, timings and appointment steps." },
  { title: "Health checks", text: "A simple section for check-ups and routine visits." },
  { title: "Visit & contact", text: "Easy directions, phone number and a direct enquiry form." },
];

const SHOP_SERVICES = [
  { title: "New collection", text: "Show the latest pieces or ranges with clear categories." },
  { title: "Store details", text: "Opening hours, location and phone number in one place." },
  { title: "Personal help", text: "A quick WhatsApp button for stock and size questions." },
];

const B2B_SERVICES = [
  { title: "What we offer", text: "A clear list of services, capabilities and who they are for." },
  { title: "How we work", text: "Simple steps from first contact to delivery." },
  { title: "Get in touch", text: "Phone, email and a direct enquiry path on one page." },
];

export const COUNTRIES: CountryConfig[] = [
  { name: "India", code: "IN", dial: "91", region: "india", cities: ["Mumbai", "Delhi", "Bengaluru", "Hyderabad", "Pune", "Kolkata", "Chennai", "Ahmedabad", "Jaipur", "Surat", "Lucknow", "Kanpur", "Nagpur", "Indore", "Bhopal", "Visakhapatnam", "Patna", "Vadodara", "Coimbatore", "Kochi"] },
  { name: "United States", code: "US", dial: "1", region: "international", cities: ["New York", "Los Angeles", "Chicago", "Houston", "Phoenix", "Philadelphia", "San Antonio", "San Diego", "Dallas", "San Jose", "Austin", "Jacksonville", "Fort Worth", "Columbus", "Charlotte", "San Francisco", "Indianapolis", "Seattle", "Denver", "Washington"] },
  { name: "United Kingdom", code: "GB", dial: "44", region: "international", cities: ["London", "Birmingham", "Manchester", "Leeds", "Glasgow", "Liverpool", "Bristol", "Sheffield", "Edinburgh", "Cardiff", "Belfast", "Newcastle", "Nottingham", "Southampton", "Leicester"] },
  { name: "Canada", code: "CA", dial: "1", region: "international", cities: ["Toronto", "Montreal", "Vancouver", "Calgary", "Edmonton", "Ottawa", "Winnipeg", "Quebec City", "Hamilton", "Kitchener", "London", "Victoria", "Halifax", "Oshawa", "Windsor"] },
  { name: "Australia", code: "AU", dial: "61", region: "international", cities: ["Sydney", "Melbourne", "Brisbane", "Perth", "Adelaide", "Gold Coast", "Canberra", "Newcastle", "Wollongong", "Hobart", "Geelong", "Townsville", "Cairns", "Darwin", "Toowoomba"] },
  { name: "United Arab Emirates", code: "AE", dial: "971", region: "international", cities: ["Dubai", "Abu Dhabi", "Sharjah", "Ajman", "Ras Al Khaimah", "Fujairah", "Al Ain", "Umm Al Quwain"] },
  { name: "Singapore", code: "SG", dial: "65", region: "international", cities: ["Singapore"] },
  { name: "Germany", code: "DE", dial: "49", region: "international", cities: ["Berlin", "Hamburg", "Munich", "Cologne", "Frankfurt", "Stuttgart", "Düsseldorf", "Leipzig", "Dortmund", "Essen", "Bremen", "Dresden", "Hanover", "Nuremberg"] },
  { name: "France", code: "FR", dial: "33", region: "international", cities: ["Paris", "Marseille", "Lyon", "Toulouse", "Nice", "Nantes", "Strasbourg", "Montpellier", "Bordeaux", "Lille", "Rennes", "Reims", "Le Havre", "Saint-Étienne"] },
  { name: "Netherlands", code: "NL", dial: "31", region: "international", cities: ["Amsterdam", "Rotterdam", "The Hague", "Utrecht", "Eindhoven", "Tilburg", "Groningen", "Almere", "Breda", "Nijmegen"] },
  { name: "Spain", code: "ES", dial: "34", region: "international", cities: ["Madrid", "Barcelona", "Valencia", "Seville", "Zaragoza", "Málaga", "Murcia", "Palma", "Las Palmas", "Bilbao", "Alicante", "Córdoba", "Valladolid"] },
  { name: "Italy", code: "IT", dial: "39", region: "international", cities: ["Rome", "Milan", "Naples", "Turin", "Palermo", "Genoa", "Bologna", "Florence", "Bari", "Catania", "Venice", "Verona", "Messina", "Padua"] },
  { name: "Japan", code: "JP", dial: "81", region: "international", cities: ["Tokyo", "Yokohama", "Osaka", "Nagoya", "Sapporo", "Fukuoka", "Kobe", "Kyoto", "Kawasaki", "Saitama", "Hiroshima", "Sendai"] },
  { name: "South Korea", code: "KR", dial: "82", region: "international", cities: ["Seoul", "Busan", "Incheon", "Daegu", "Daejeon", "Gwangju", "Suwon", "Ulsan", "Changwon", "Goyang"] },
  { name: "New Zealand", code: "NZ", dial: "64", region: "international", cities: ["Auckland", "Wellington", "Christchurch", "Hamilton", "Tauranga", "Napier-Hastings", "Dunedin", "Palmerston North", "Nelson", "Rotorua"] },
  { name: "South Africa", code: "ZA", dial: "27", region: "international", cities: ["Johannesburg", "Cape Town", "Durban", "Pretoria", "Port Elizabeth", "Bloemfontein", "East London", "Polokwane", "Kimberley", "Nelspruit"] },
  { name: "Brazil", code: "BR", dial: "55", region: "international", cities: ["São Paulo", "Rio de Janeiro", "Brasília", "Salvador", "Fortaleza", "Belo Horizonte", "Manaus", "Curitiba", "Recife", "Porto Alegre", "Belém", "Goiânia"] },
  { name: "Mexico", code: "MX", dial: "52", region: "international", cities: ["Mexico City", "Guadalajara", "Monterrey", "Puebla", "Tijuana", "León", "Juárez", "Zapopan", "Mérida", "San Luis Potosí", "Querétaro", "Aguascalientes"] },
  { name: "Saudi Arabia", code: "SA", dial: "966", region: "international", cities: ["Riyadh", "Jeddah", "Mecca", "Medina", "Dammam", "Khobar", "Tabuk", "Abha", "Buraidah", "Khamis Mushait"] },
  { name: "Qatar", code: "QA", dial: "974", region: "international", cities: ["Doha", "Al Rayyan", "Al Wakrah", "Al Khor", "Umm Salal", "Lusail"] },
  { name: "Hong Kong", code: "HK", dial: "852", region: "international", cities: ["Hong Kong", "Kowloon", "New Territories", "Central", "Tsim Sha Tsui", "Mong Kok"] },
  { name: "Ireland", code: "IE", dial: "353", region: "international", cities: ["Dublin", "Cork", "Limerick", "Galway", "Waterford", "Drogheda", "Dundalk", "Swords", "Bray", "Navan"] },
  { name: "Switzerland", code: "CH", dial: "41", region: "international", cities: ["Zurich", "Geneva", "Basel", "Lausanne", "Bern", "Winterthur", "Lucerne", "St. Gallen", "Lugano", "Biel"] },
  { name: "Sweden", code: "SE", dial: "46", region: "international", cities: ["Stockholm", "Gothenburg", "Malmö", "Uppsala", "Västerås", "Örebro", "Linköping", "Helsingborg", "Jönköping", "Norrköping"] },
  { name: "Norway", code: "NO", dial: "47", region: "international", cities: ["Oslo", "Bergen", "Trondheim", "Stavanger", "Drammen", "Fredrikstad", "Kristiansand", "Sandnes", "Tromsø", "Sarpsborg"] },
  { name: "Denmark", code: "DK", dial: "45", region: "international", cities: ["Copenhagen", "Aarhus", "Odense", "Aalborg", "Esbjerg", "Randers", "Kolding", "Horsens", "Vejle", "Roskilde"] },
  { name: "Belgium", code: "BE", dial: "32", region: "international", cities: ["Brussels", "Antwerp", "Ghent", "Charleroi", "Liège", "Bruges", "Namur", "Leuven", "Mons", "Aalst"] },
  { name: "Poland", code: "PL", dial: "48", region: "international", cities: ["Warsaw", "Kraków", "Łódź", "Wrocław", "Poznań", "Gdańsk", "Szczecin", "Bydgoszcz", "Lublin", "Białystok"] },
  { name: "Turkey", code: "TR", dial: "90", region: "international", cities: ["Istanbul", "Ankara", "Izmir", "Bursa", "Antalya", "Adana", "Konya", "Gaziantep", "Mersin", "Kayseri"] },
  { name: "Indonesia", code: "ID", dial: "62", region: "international", cities: ["Jakarta", "Surabaya", "Bandung", "Medan", "Bekasi", "Tangerang", "Depok", "Semarang", "Palembang", "Makassar"] },
  { name: "Malaysia", code: "MY", dial: "60", region: "international", cities: ["Kuala Lumpur", "George Town", "Ipoh", "Shah Alam", "Petaling Jaya", "Johor Bahru", "Malacca City", "Kota Kinabalu", "Kuching", "Alor Setar"] },
  { name: "Thailand", code: "TH", dial: "66", region: "international", cities: ["Bangkok", "Chiang Mai", "Phuket", "Pattaya", "Hat Yai", "Nonthaburi", "Udon Thani", "Khon Kaen", "Nakhon Ratchasima", "Chonburi"] },
  { name: "Philippines", code: "PH", dial: "63", region: "international", cities: ["Manila", "Quezon City", "Davao City", "Cebu City", "Zamboanga City", "Antipolo", "Pasig", "Taguig", "Makati", "Bacolod"] },
  { name: "Vietnam", code: "VN", dial: "84", region: "international", cities: ["Ho Chi Minh City", "Hanoi", "Da Nang", "Hai Phong", "Can Tho", "Bien Hoa", "Hue", "Nha Trang", "Vung Tau", "Buon Ma Thuot"] },
  { name: "Bangladesh", code: "BD", dial: "880", region: "international", cities: ["Dhaka", "Chittagong", "Khulna", "Rajshahi", "Sylhet", "Rangpur", "Barisal", "Comilla", "Narayanganj", "Gazipur"] },
  { name: "Sri Lanka", code: "LK", dial: "94", region: "international", cities: ["Colombo", "Dehiwala-Mount Lavinia", "Moratuwa", "Negombo", "Kandy", "Galle", "Jaffna", "Trincomalee", "Batticaloa", "Anuradhapura"] },
  { name: "Nepal", code: "NP", dial: "977", region: "international", cities: ["Kathmandu", "Pokhara", "Lalitpur", "Bharatpur", "Birgunj", "Biratnagar", "Dharan", "Butwal", "Hetauda", "Bhimdatta"] },
  { name: "Pakistan", code: "PK", dial: "92", region: "international", cities: ["Karachi", "Lahore", "Faisalabad", "Rawalpindi", "Gujranwala", "Peshawar", "Multan", "Hyderabad", "Islamabad", "Quetta"] },
  { name: "Kenya", code: "KE", dial: "254", region: "international", cities: ["Nairobi", "Mombasa", "Kisumu", "Nakuru", "Eldoret", "Malindi", "Kitale", "Garissa", "Kakamega", "Thika"] },
  { name: "Nigeria", code: "NG", dial: "234", region: "international", cities: ["Lagos", "Kano", "Ibadan", "Abuja", "Port Harcourt", "Benin City", "Kaduna", "Maiduguri", "Zaria", "Aba"] },
  { name: "Egypt", code: "EG", dial: "20", region: "international", cities: ["Cairo", "Alexandria", "Giza", "Shubra El Kheima", "Port Said", "Suez", "Luxor", "Mansoura", "Tanta", "Asyut"] },
  { name: "Israel", code: "IL", dial: "972", region: "international", cities: ["Jerusalem", "Tel Aviv", "Haifa", "Rishon LeZion", "Petah Tikva", "Ashdod", "Netanya", "Beersheba", "Holon", "Bnei Brak"] },
  { name: "Chile", code: "CL", dial: "56", region: "international", cities: ["Santiago", "Puente Alto", "Antofagasta", "Viña del Mar", "Valparaíso", "Talcahuano", "San Bernardo", "Temuco", "Iquique", "Concepción"] },
  { name: "Argentina", code: "AR", dial: "54", region: "international", cities: ["Buenos Aires", "Córdoba", "Rosario", "Mendoza", "San Miguel de Tucumán", "La Plata", "Mar del Plata", "Salta", "Santa Fe", "San Juan"] },
  { name: "Colombia", code: "CO", dial: "57", region: "international", cities: ["Bogotá", "Medellín", "Cali", "Barranquilla", "Cartagena", "Cúcuta", "Bucaramanga", "Pereira", "Santa Marta", "Ibagué"] },
  { name: "Peru", code: "PE", dial: "51", region: "international", cities: ["Lima", "Arequipa", "Trujillo", "Chiclayo", "Piura", "Iquitos", "Cusco", "Huancayo", "Tacna", "Juliaca"] },
  { name: "Morocco", code: "MA", dial: "212", region: "international", cities: ["Casablanca", "Rabat", "Fes", "Marrakech", "Tangier", "Agadir", "Meknes", "Oujda", "Kenitra", "Tetouan"] },
  { name: "Ghana", code: "GH", dial: "233", region: "international", cities: ["Accra", "Kumasi", "Tamale", "Takoradi", "Ashaiman", "Sunyani", "Cape Coast", "Obuasi", "Tema", "Koforidua"] },
];

const GENERIC_SERVICES = [
  { title: "What we offer", text: "A clear view of the main services and who they are for." },
  { title: "How to reach us", text: "Phone, email and location in one place." },
  { title: "Why choose us", text: "Share the one thing that makes this business different." },
];

export const CATEGORIES: Category[] = [
  { id: "restaurant", label: "Restaurants", selectors: [{ key: "amenity", value: "restaurant" }], services: FOOD_SERVICES },
  { id: "cafe", label: "Cafés", selectors: [{ key: "amenity", value: "cafe" }], services: FOOD_SERVICES },
  { id: "gym", label: "Gyms & fitness studios", selectors: [{ key: "leisure", value: "fitness_centre" }, { key: "amenity", value: "gym" }], services: [{ title: "Strength & cardio", text: "Show the equipment and training areas with simple, honest details." }, { title: "Personal coaching", text: "Explain who the sessions are for and how to book a first visit." }, { title: "Memberships", text: "A clean space for plan names, timings and enquiry buttons." }] },
  { id: "salon", label: "Salons & beauty studios", selectors: [{ key: "shop", value: "beauty" }, { key: "shop", value: "hairdresser" }], services: SHOP_SERVICES },
  { id: "hotel", label: "Hotels & stays", selectors: [{ key: "tourism", value: "hotel" }, { key: "tourism", value: "guest_house" }], services: [{ title: "Rooms & suites", text: "Simple room types with the key details guests ask about first." }, { title: "Local experience", text: "A short guide to the area and what guests can do nearby." }, { title: "Bookings", text: "Direct call and WhatsApp buttons to reduce back-and-forth." }] },
  { id: "clinic", label: "Clinics", selectors: [{ key: "amenity", value: "clinic" }, { key: "healthcare", value: "clinic" }, { key: "amenity", value: "doctors" }], services: HEALTH_SERVICES },
  { id: "dentist", label: "Dental clinics", selectors: [{ key: "amenity", value: "dentist" }, { key: "healthcare", value: "dentist" }], services: HEALTH_SERVICES },
  { id: "realestate", label: "Real estate agents", selectors: [{ key: "office", value: "estate_agent" }], services: B2B_SERVICES },
  { id: "construction", label: "Construction companies", selectors: [{ key: "office", value: "construction" }, { key: "craft", value: "builder" }], services: B2B_SERVICES },
  { id: "fitnessequipment", label: "Fitness equipment manufacturers", selectors: [{ key: "man_made", value: "works", nameRegex: "fitness|gym|equipment" }, { key: "office", value: "company", nameRegex: "fitness|gym|equipment" }], services: B2B_SERVICES },
  { id: "gymequipment", label: "Commercial gym equipment suppliers", selectors: [{ key: "shop", value: "sports" }, { key: "shop", value: "fitness" }], services: SHOP_SERVICES },
  { id: "retail", label: "Retail shops", selectors: [{ key: "shop", value: "clothes" }, { key: "shop", value: "retail" }], services: SHOP_SERVICES },
  { id: "ecommerce", label: "E-commerce businesses", selectors: [{ key: "shop", requiresWebsite: true }], services: SHOP_SERVICES },
  { id: "education", label: "Educational institutions", selectors: [{ key: "amenity", value: "school" }, { key: "amenity", value: "college" }, { key: "amenity", value: "university" }], services: [{ title: "Courses & programmes", text: "A clear view of what is taught and who it is for." }, { title: "Admissions", text: "Simple steps for enquiries, visits and applications." }, { title: "Contact", text: "Phone, email and location in one place." }] },
  { id: "marketing", label: "Marketing agencies", selectors: [{ key: "office", value: "advertising_agency" }, { key: "office", value: "marketing" }], services: B2B_SERVICES },
  { id: "digital", label: "Digital agencies", selectors: [{ key: "office", value: "it" }, { key: "office", value: "company", nameRegex: "digital|software|web|app" }], services: B2B_SERVICES },
  { id: "manufacturer", label: "Manufacturers", selectors: [{ key: "man_made", value: "works" }, { key: "craft" }, { key: "industrial" }], services: B2B_SERVICES },
  { id: "professionals", label: "Professional services", selectors: [{ key: "office", value: "lawyer" }, { key: "office", value: "accountant" }, { key: "office", value: "financial" }, { key: "office", value: "insurance" }, { key: "office", value: "consultant" }], services: B2B_SERVICES },
  { id: "other", label: "Other small & medium businesses", selectors: [{ key: "office", value: "company" }], services: GENERIC_SERVICES },
];

export const DEFAULT_SEARCH: LeadSearch = {
  country: "India",
  city: "Mumbai",
  category: "restaurant",
  region: "india",
  limit: 5,
};

export function findCountry(name: string): CountryConfig | undefined {
  return COUNTRIES.find((country) => country.name.toLowerCase() === name.toLowerCase());
}

export function findCategory(id: string): Category | undefined {
  return CATEGORIES.find((category) => category.id === id);
}

export function countryNames(): string[] {
  return COUNTRIES.map((country) => country.name);
}

export function citiesForCountry(name: string): string[] {
  return findCountry(name)?.cities || [];
}

export function dialCodeForCountry(name: string): string | undefined {
  return findCountry(name)?.dial;
}

export function regionForCountry(name: string): Region {
  return findCountry(name)?.region || "international";
}

