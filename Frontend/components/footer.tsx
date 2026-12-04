'use client';

import Image from "next/image";
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { navItems } from '@/lib/navItems';

const footerLinks = navItems.filter(({ href }) => href !== "/");

const footerLinkClass = "inline-flex min-h-8 items-center rounded-sm underline focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-blue-500";

export function Footer() {
    const pathname = usePathname();
    return (
        <footer className="flex flex-wrap items-start gap-6">
            <div className="flex flex-col w-fit">
                <Image src="/evbl_logo.png" alt="" width={80} height={80} className="w-20 h-auto" />
            </div>
            <div className="flex flex-col w-auto gap-1">
                {footerLinks.map(({ label, href }) => (
                    <Link aria-current={pathname === href ? "page" : undefined} className={footerLinkClass} key={href} href={href}>
                        {label}
                    </Link>
                ))}
                <Link aria-current={pathname === "/accessibility" ? "page" : undefined} className={footerLinkClass} href="/accessibility">Accessibility</Link>
                <Link aria-current={pathname === "/privacy" ? "page" : undefined} className={footerLinkClass} href="/privacy">Privacy Policy</Link>
                <Link aria-current={pathname === "/terms" ? "page" : undefined} className={footerLinkClass} href="/terms">Terms of Service</Link>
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
