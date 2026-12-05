"use client";
const objectives = [
  {
    title: "Centralized Information",
    icon: (
  // Database/Stack icon (layers)
  <svg className="objective-icon mx-auto mb-2 h-10 w-10 text-logo-green" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <ellipse cx="12" cy="6" rx="8" ry="3" />
    <path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" />
  </svg>
),
    desc: "Bring electric vehicle battery recycling, disposal, and end-of-life policies together in one accessible platform. Provide a centralized index where stakeholders, policymakers, corporations, and consumers can find relevant information.",
  },
  {
    title: "Policy Tracking",
    icon: (
      // Map Pin icon
      <svg className="objective-icon-emphasis mx-auto mb-2 h-10 w-10 text-logo-green" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" d="M12 21s7-6.17 7-11A7 7 0 0 0 5 10c0 4.83 7 11 7 11Z" />
        <circle cx={12} cy={10} r={3} />
      </svg>
    ),
    desc: "Track municipal and state legislation related to electric vehicle battery recycling and disposal. Help users understand how different municipalities are addressing end-of-life battery management.",
  },
  {
    title: "Accessible Research",
    icon: (
      // Search/Explore icon
      <svg className="objective-icon-emphasis mx-auto mb-2 h-10 w-10 text-logo-green" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <circle cx={11} cy={11} r={8} />
        <path strokeLinecap="round" d="M21 21l-3.6-3.6" />
      </svg>
    ),
    desc: "Make policy information easier to discover through a user-friendly web dashboard. Allow users to explore relevant legislation and compare how different areas approach battery lifecycle management.",
  },
  {
    title: "Future Sustainability",
    icon: (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    className="objective-icon mx-auto mb-2 h-10 w-10 text-logo-green"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"></path>
    <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"></path>
  </svg>
),
    desc: "Establish an information resource that can support future electric and hybrid vehicle battery recycling initiatives. Help lay the groundwork for further research into responsible battery disposal and recycling.",
  },
];

export function Objectives() {
  return (
    <div className="w-full flex flex-col items-center py-8">
      <div className="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {objectives.map((o) => (
  <div
    key={o.title}
    className="flex h-full flex-col items-center rounded-2xl border border-lightest-green bg-lightest-green p-6 shadow"
  >
    <span aria-hidden="true">{o.icon}</span>
    <h3 className="mb-2 text-center text-lg font-bold text-title">
      {o.title}
    </h3>
    <p className="text-gray-700 text-sm text-center">{o.desc}</p>
  </div>
))}
      </div>
    </div>
  );
}
