'use client';

import Image from "next/image";
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { navItems } from '@/lib/navItems';

export function NavBar() {
    const pathname = usePathname();
    return (
        <nav className="sticky top-0 z-50 flex flex-row items-center">
            <div className="flex flex-auto flex-col w-1/5">
                <Link aria-label="EVBL Index home" href="/">
                    <Image src="/evbl_logo.png" alt="EVBL Index Logo" width={80} height={80} className="w-20 h-auto" />
                </Link>
            </div>

            <div className="flex flex-auto flex-row w-3/5 gap-4 justify-end-safe items-center">
                {navItems.map(({ label, href }) => {
                    const isActive = pathname === href;
                    return (
                        <button key={href}
                                className={`${isActive ? 'bg-button-light' : 'hover:bg-button-light'}`}>
                            <Link href={href}>{label}</Link>
                        </button>
                    );
                })}
            </div>
            <div className="flex flex-auto flex-row w-1/5 gap-4 justify-end-safe">
                <button className="button-light">Sign In</button>
                <button className="button-dark">Register</button>
            </div>
        </nav>
    );
}
