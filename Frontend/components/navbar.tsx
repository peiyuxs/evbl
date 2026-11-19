'use client';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { navItems } from '@/lib/navItems';

export function NavBar() {
    const pathname = usePathname();
    return (
        <nav className="items-center">
            <div className="flex flex-auto flex-col w-1/5">
                <img src="/evbl_logo.png" width="80px" height="auto" />
            </div>

            <div className="flex flex-auto flex-row w-3/5 gap-4 justify-end-safe items-center">
                {navItems.map(({ label, href }) => {
                    const isActive = pathname === href;
                    return (
                        <button key={href}
                                className={`${isActive
                                    ? 'bg-button-light'
                                    : 'hover:bg-button-light'}`}>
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