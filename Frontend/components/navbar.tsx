'use client';

import Image from "next/image";
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Show, SignInButton, UserButton } from '@clerk/nextjs';
import { navItems } from '@/lib/navItems';

export function NavBar() {
    const pathname = usePathname();
    return (
        <nav aria-label="Primary" className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <div className="flex shrink-0">
                    <Link aria-label="EVBL Index home" href="/">
                        <Image src="/evbl_logo.png" alt="" width={80} height={80} className="w-20 h-auto" />
                    </Link>
                </div>

                <div className="flex flex-1 flex-wrap items-center gap-2">
                    {navItems.map(({ label, href }) => {
                        const isActive = pathname === href;
                        return (
                            <Link
                                aria-current={isActive ? "page" : undefined}
                                className={`rounded-lg px-3 py-2 ${isActive ? "bg-button-light font-semibold underline" : "hover:bg-button-light"}`}
                                href={href}
                                key={href}
                            >
                                {label}
                            </Link>
                        );
                    })}
                </div>

                <Show when="signed-out">
                    <SignInButton mode="modal">
                        <button className="rounded-lg px-3 py-2 hover:bg-button-light" type="button">
                            Sign in
                        </button>
                    </SignInButton>
                </Show>
                <Show when="signed-in">
                    <UserButton />
                </Show>
        </nav>
    );
}
