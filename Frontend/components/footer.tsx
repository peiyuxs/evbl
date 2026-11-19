'use client';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { navItems } from '@/lib/navItems';

export function Footer() {
    const pathname = usePathname();
    return (
        <footer className="flex flex-row gap-20 items-start">
            <div className="flex flex-col w-fit">
                <img src="/evbl_logo.png" className="w-20 h-auto" />
            </div>
            <div className="flex flex-col w-auto gap-1">
                {navItems.map(({ label, href }) => {
                    const isActive = pathname === href;
                    return (
                        <Link key={href} href={href}>
                            {label}
                        </Link>
                    );
                })}
            </div>
            <div className="flex flex-col w-fit gap-2 items-end-safe self-center ml-auto">
                <h3 className="font-bold text-title">
                    Electric Vehicle Battery Lifecycle Index
                </h3>
                <p className="text-xs">2026 &nbsp;&copy;&nbsp;
                    New Jersey Institute of Technology
                    Department of Chemistry, Sustainability, and the Circular Economy
                </p>
            </div>
        </footer>
    );
}