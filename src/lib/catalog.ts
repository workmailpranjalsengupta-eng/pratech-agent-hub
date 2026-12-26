import type { LeadSearch, Region } from "./types";

export type City = {
  name: string;
  country: string;
  region: Region;
  lat: number;
  lon: number;
};

export type Category = {
  id: string;
  label: string;
  osmKey: string;
  osmValue: string;
  services: { title: string; text: string }[];
};

export const CITIES: City[] = [
  { name: "Mumbai", country: "India", region: "india", lat: 19.076, lon: 72.8777 },
  { name: "Delhi", country: "India", region: "india", lat: 28.6139, lon: 77.209 },
  { name: "Bengaluru", country: "India", region: "india", lat: 12.9716, lon: 77.5946 },
  { name: "Hyderabad", country: "India", region: "india", lat: 17.385, lon: 78.4867 },
  { name: "Pune", country: "India", region: "india", lat: 18.5204, lon: 73.8567 },
  { name: "Kolkata", country: "India", region: "india", lat: 22.5726, lon: 88.3639 },
  { name: "Chennai", country: "India", region: "india", lat: 13.0827, lon: 80.2707 },
  { name: "Ahmedabad", country: "India", region: "india", lat: 23.0225, lon: 72.5714 },
  { name: "Jaipur", country: "India", region: "india", lat: 26.9124, lon: 75.7873 },
  { name: "Surat", country: "India", region: "india", lat: 21.1702, lon: 72.8311 },
  { name: "London", country: "United Kingdom", region: "international", lat: 51.5074, lon: -0.1278 },
  { name: "New York", country: "United States", region: "international", lat: 40.7128, lon: -74.006 },
  { name: "Dubai", country: "United Arab Emirates", region: "international", lat: 25.2048, lon: 55.2708 },
  { name: "Singapore", country: "Singapore", region: "international", lat: 1.3521, lon: 103.8198 },
  { name: "Toronto", country: "Canada", region: "international", lat: 43.6532, lon: -79.3832 },
  { name: "Sydney", country: "Australia", region: "international", lat: -33.8688, lon: 151.2093 },
  { name: "Los Angeles", country: "United States", region: "international", lat: 34.0522, lon: -118.2437 },
  { name: "Chicago", country: "United States", region: "international", lat: 41.8781, lon: -87.6298 },
];

export const CATEGORIES: Category[] = [
  {
    id: "restaurant",
    label: "Restaurants",
    osmKey: "amenity",
    osmValue: "restaurant",
    services: [
      { title: "Dine-in favourites", text: "A simple place for everyday meals, family dinners and time with friends." },
      { title: "Takeaway & delivery", text: "Clear opening hours and easy ordering, so regulars know how to reach you." },
      { title: "Private events", text: "A short section for group bookings, celebrations and special evenings." },
    ],
  },
  {
    id: "cafe",
    label: "Cafés",
    osmKey: "amenity",
    osmValue: "cafe",
    services: [
      { title: "Coffee & fresh bakes", text: "A warm, simple place for a morning cup or an afternoon break." },
      { title: "Work-friendly corners", text: "Tell guests about seating, Wi-Fi and quiet hours in a clear way." },
      { title: "Events & catering", text: "A compact section for private meet-ups, small events and bulk orders." },
    ],
  },
  {
    id: "gym",
    label: "Gyms & fitness studios",
    osmKey: "leisure",
    osmValue: "fitness_centre",
    services: [
      { title: "Strength & cardio", text: "Show the equipment and training areas with simple, honest details." },
      { title: "Personal coaching", text: "Explain who the sessions are for and how to book a first visit." },
      { title: "Memberships", text: "A clean space for plan names, timings and enquiry buttons." },
    ],
  },
  {
    id: "salon",
    label: "Salons & beauty studios",
    osmKey: "shop",
    osmValue: "beauty",
    services: [
      { title: "Hair & styling", text: "A clear list of services, timings and how to book." },
      { title: "Skin & beauty", text: "Short, useful descriptions with space for your real price list." },
      { title: "Bridal & events", text: "A dedicated section for appointments and special occasion packages." },
    ],
  },
  {
    id: "hotel",
    label: "Hotels & stays",
    osmKey: "tourism",
    osmValue: "hotel",
    services: [
      { title: "Rooms & suites", text: "Simple room types with the key details guests ask about first." },
      { title: "Local experience", text: "A short guide to the area and what guests can do nearby." },
      { title: "Bookings", text: "Direct call and WhatsApp buttons to reduce back-and-forth." },
    ],
  },
  {
    id: "clinic",
    label: "Clinics",
    osmKey: "amenity",
    osmValue: "clinic",
    services: [
      { title: "General care", text: "Clear information about services, timings and appointment steps." },
      { title: "Health checks", text: "A simple section for check-ups and routine visits." },
      { title: "Visit & contact", text: "Easy directions, phone number and a direct enquiry form." },
    ],
  },
  {
    id: "dentist",
    label: "Dental clinics",
    osmKey: "amenity",
    osmValue: "dentist",
    services: [
      { title: "Routine check-ups", text: "Make it easy for new patients to understand the first visit." },
      { title: "Cosmetic dentistry", text: "A clean section for treatments, with space for real details." },
      { title: "Appointments", text: "Phone, WhatsApp and clinic hours placed front and centre." },
    ],
  },
  {
    id: "realestate",
    label: "Real estate agents",
    osmKey: "office",
    osmValue: "estate_agent",
    services: [
      { title: "Buying a home", text: "A clear path for buyers to share what they are looking for." },
      { title: "Selling a property", text: "Simple information for owners who want to list a property." },
      { title: "Rentals", text: "A space for current requirements and rental enquiries." },
    ],
  },
  {
    id: "retail",
    label: "Clothing & retail shops",
    osmKey: "shop",
    osmValue: "clothes",
    services: [
      { title: "New collection", text: "Show the latest pieces or ranges with clear categories." },
      { title: "Store details", text: "Opening hours, location and phone number in one place." },
      { title: "Personal help", text: "A quick WhatsApp button for stock and size questions." },
    ],
  },
  {
    id: "bakery",
    label: "Bakeries",
    osmKey: "shop",
    osmValue: "bakery",
    services: [
      { title: "Fresh bakes", text: "A simple view of breads, cakes and everyday treats." },
      { title: "Custom cakes", text: "A clear section for orders, flavours and advance notice." },
      { title: "Visit us", text: "Opening hours, location and a direct call button." },
    ],
  },
];

export const DEFAULT_SEARCH: LeadSearch = {
  city: "Mumbai",
  category: "restaurant",
  region: "india",
  limit: 5,
};

export function findCity(name: string): City | undefined {
  return CITIES.find((city) => city.name.toLowerCase() === name.toLowerCase());
}

export function findCategory(id: string): Category | undefined {
  return CATEGORIES.find((category) => category.id === id);
}

export function cityNamesForRegion(region: Region): string[] {
  return CITIES.filter((city) => city.region === region).map((city) => city.name);
}
