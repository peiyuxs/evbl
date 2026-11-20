// Frontend/components/partners.tsx
export function PartnersMarquee() {
  const partners = [
    { name: "NJIT Department of Chemistry", logo: "/New_Jersey_IT_logo.svg.webp" },
    { name: "NJIT Jordan Hu College of Science and Liberal Arts", logo: "/New_Jersey_IT_logo.svg.webp" },
    { name: "New Jersey Department of Environmental Protection", logo: "/Seal_of_the_New_Jersey_Department_of_Environmental_Protection.png" },
  ];
  return (
    <div className="overflow-hidden w-full py-8">
      <div className="inline-flex animate-marquee gap-16" style={{ minWidth: '200vw' }}>
        {[...partners, ...partners, ...partners, ...partners].map(({name, logo}, idx) => (
          <div
            key={name + idx}
            className="flex flex-col items-center justify-center px-14 py-8 rounded-2xl border border-[var(--color-lightest-green)] bg-[var(--color-lightest-green)] text-[var(--color-title)] font-semibold shadow-lg mx-8 text-center min-w-[22rem] max-w-md w-full"
          >
            <img src={logo} alt={name} className="max-h-32 w-auto mb-6" />
            <span className="text-lg font-semibold leading-tight break-words">{name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}