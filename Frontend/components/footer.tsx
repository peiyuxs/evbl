'use client';

import Image from "next/image";
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { navItems } from '@/lib/navItems';

export function Footer() {
    const pathname = usePathname();
    return (
        <footer className="flex shrink-0 flex-row items-start gap-20">
            <div className="flex flex-col w-fit">
                <Link aria-label="EVBL Index home" href="/">
                    <Image
                        src="/evbl_logo.png"
                        alt="EVBL Index Logo"
                        width={80} height={80}
                        className="w-20 h-auto"
                    />
                </Link>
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
