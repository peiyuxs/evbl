export default function NavBar() {
    return (
        <nav>
            <div className="flex flex-auto flex-col w-1/5">
                <img src="/evbl_logo.png" width="80px" height="auto" />
            </div>

            <div className="flex flex-auto flex-row w-3/5 gap-10 justify-end-safe">
                <a>Home</a>
                <a>Search</a>
                <a>Objectives</a>
                <a>Partners</a>
                <a>About</a>
                <a>Updates</a>
            </div>
            <div className="flex flex-auto flex-row w-1/5 gap-10 justify-end-safe">
                <a>Sign In</a>
                <a>Register</a>
            </div>
        </nav>
    );
}