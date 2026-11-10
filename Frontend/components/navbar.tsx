export default function NavBar() {
    return (
        <nav>
            <div className="flex flex-auto flex-col w-1/5">
                <img src="/evbl_logo.png" width="80px" height="auto" />
            </div>

            <div className="flex flex-auto flex-col w-3/5 items-end-safe ">
                <div className="flex flex-auto flex-row gap-10">
                    <a>Home</a>
                    <a>Search</a>
                    <a>Objectives</a>
                    <a>Partners</a>
                    <a>About</a>
                    <a>Updates</a>
                </div>
            </div>
            <div className="flex flex-auto flex-col w-1/5 text-right">
                meow
            </div>
        </nav>
    );
}