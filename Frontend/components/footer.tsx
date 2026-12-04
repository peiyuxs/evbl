'use client';

import Image from "next/image";
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { navItems } from '@/lib/navItems';

const footerLinks = navItems.filter(({ href }) => href !== "/");

export function Footer() {
    const pathname = usePathname();
    return (
        <footer className="flex flex-wrap items-start gap-6">
            <div className="flex flex-col w-fit">
                <Image src="/evbl_logo.png" alt="" width={80} height={80} className="w-20 h-auto" />
            </div>
            <div className="flex flex-col w-auto gap-1">
                {footerLinks.map(({ label, href }) => {
                    const isActive = pathname === href;
                    return (
                        <Link aria-current={isActive ? "page" : undefined} className="inline-flex min-h-8 items-center rounded-sm underline" key={href} href={href}>
                            {label}
                        </Link>
                    );
                })}
                <Link aria-current={pathname === "/accessibility" ? "page" : undefined} className="inline-flex min-h-8 items-center rounded-sm underline" href="/accessibility">Accessibility</Link>
            </div>
            <div className="flex flex-col gap-2 sm:ml-auto items-end">
                <p className="text-xl font-bold text-title">
                    Electric Vehicle Battery Lifecycle Index
                </p>
                <p className="text-xs">2026 &nbsp;&copy;&nbsp;
                    New Jersey Institute of Technology
                    Department of Chemistry, Sustainability, and the Circular Economy
                </p>
            </div>
        </footer>
    );
}
