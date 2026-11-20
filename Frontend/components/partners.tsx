export function PartnersMarquee() {
  const partners = [
    { name: "NJIT Department of Chemistry", logo: "/New_Jersey_IT_logo.svg.webp" },
    { name: "NJIT Jordan Hu College of Science and Liberal Arts", logo: "/New_Jersey_IT_logo.svg.webp" },
    { name: "New Jersey Department of Environmental Protection", logo: "/Seal_of_the_New_Jersey_Department_of_Environmental_Protection.png" },
  ];
  return (
    <div className="flex w-max gap-8 px-4">
        {partners.map(({ name, logo }) => (
          <div
            key={name}
            className="flex w-72 shrink-0 flex-col items-center justify-center rounded-2xl border border-lightest-green bg-lightest-green px-8 py-8 text-center font-semibold text-title shadow-lg"
          >
            <img src={logo} alt={name} className="max-h-32 w-auto mb-6" />
            <span className="text-lg font-semibold leading-tight break-words">{name}</span>
          </div>
        ))}
    </div>
  );
}
