// Hand-written PageModels shaped exactly like scanPage() output.

export const checkoutModel = {
  url: "https://skycramp.example/checkout",
  title: "SkyCramp — Checkout",
  lang: "en",
  headings: [
    { level: 1, text: "Complete your booking", region: "main" },
    { level: 2, text: "Passenger details", region: "main" },
    { level: 2, text: "Extras", region: "main" },
    { level: 3, text: "Hot deals", region: "aside" },
  ],
  controls: [
    { id: "e1", kind: "link", label: "Flights", context: "", region: "nav", score: -2, prominence: 0 },
    { id: "e2", kind: "link", label: "Hotels", context: "", region: "nav", score: -2, prominence: 0 },
    { id: "e3", kind: "text", type: "text", label: "First name *", context: "Passenger details", region: "main", inForm: true, required: true, value: "" },
    { id: "e4", kind: "text", type: "text", label: "Last name *", context: "Passenger details", region: "main", inForm: true, required: true, value: "" },
    { id: "e5", kind: "text", type: "email", label: "Email *", context: "Passenger details", region: "main", inForm: true, required: true, value: "" },
    { id: "e6", kind: "text", type: "text", label: "Middle name", context: "Passenger details", region: "main", inForm: true, required: false, value: "" },
    { id: "e7", kind: "select", type: "select", label: "Title", context: "Passenger details", region: "main", inForm: true, required: true, options: [{ value: "mr", label: "Mr" }, { value: "ms", label: "Ms" }] },
    { id: "e8", kind: "checkbox", label: "Add Travel Insurance (+$39.00)", context: "Extras", region: "main", inForm: true, checked: true, upsell: true, prechecked: true },
    { id: "e9", kind: "checkbox", label: "Priority boarding (+$12.00)", context: "Extras", region: "main", inForm: true, checked: false, upsell: true },
    { id: "e10", kind: "text", type: "email", label: "Sign up for our newsletter", context: "Hot deals", region: "aside", inForm: false, value: "" },
    { id: "e11", kind: "button", label: "No thanks, I don't care about my safety", context: "Extras", region: "main", score: -4, prominence: 0, confirmshaming: true },
    { id: "e12", kind: "button", label: "Back", context: "Passenger details", region: "main", score: 1, prominence: 0 },
    { id: "e13", kind: "button", label: "Continue to payment", context: "Passenger details", region: "main", inForm: true, submit: true, score: 10, prominence: 4 },
    { id: "e14", kind: "button", label: "Accept all cookies", context: "", region: "cookie-banner", score: -6, prominence: 2 },
  ],
  texts: [
    { id: "t1", kind: "price", text: "Base fare $380.00", region: "main" },
    { id: "t2", kind: "price", text: "Taxes & fees $32.20", region: "main" },
    { id: "t3", kind: "price", text: "Total $451.20", region: "main" },
    { id: "t4", kind: "urgency", text: "Prices held for 04:59 — 23 people are looking at this flight", region: "main" },
    { id: "t5", kind: "price", text: "Paris hotels from $59", region: "aside" },
  ],
  content: "Step 2 of 4: Passenger details. Complete your booking. Lagos → London, Mon 22 Dec.",
  stats: { elements: 840, controls: 14, hidden: 6, texts: 5 },
};

export const portalModel = {
  url: "https://permits.example.gov/",
  title: "Department of Public Records & Permits",
  lang: "en",
  headings: [
    { level: 1, text: "Welcome to the Department of Public Records & Permits", region: "main" },
    { level: 2, text: "Driving permits", region: "main" },
    { level: 2, text: "Vehicle registration", region: "main" },
    { level: 2, text: "Records & certificates", region: "main" },
  ],
  controls: [
    { id: "e1", kind: "text", type: "search", label: "Search", context: "", region: "header", value: "" },
    { id: "e2", kind: "button", label: "Search", context: "", region: "header", score: 3, prominence: 1 },
    { id: "e3", kind: "link", label: "About us", context: "", region: "nav", score: -3, prominence: 0 },
    { id: "e4", kind: "link", label: "Renew a driving permit online", context: "Driving permits", region: "main", href: "/permits/renew", score: 5, prominence: 1 },
    { id: "e5", kind: "link", label: "Replace a lost or stolen permit", context: "Driving permits", region: "main", href: "/permits/replace", score: 0, prominence: 0 },
    { id: "e6", kind: "link", label: "Register a vehicle", context: "Vehicle registration", region: "main", href: "/vehicles/register", score: 2, prominence: 0 },
    { id: "e7", kind: "link", label: "Order a birth certificate", context: "Records & certificates", region: "main", href: "/records/birth", score: 0, prominence: 0 },
    { id: "e8", kind: "link", label: "Read more", context: "News", region: "main", href: "/news/1", score: -4, prominence: 0 },
    { id: "e9", kind: "link", label: "Privacy", context: "", region: "footer", score: -4, prominence: 0 },
  ],
  texts: [{ id: "t1", kind: "alert", text: "Offices closed on 25 December", region: "main" }],
  content: "Welcome. Driving permits. Renew a driving permit online. Vehicle registration. Records & certificates.",
  stats: { elements: 1200, controls: 9, hidden: 30, texts: 1 },
};
