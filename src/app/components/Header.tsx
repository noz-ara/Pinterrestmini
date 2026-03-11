import { Link, useLocation, useNavigate } from 'react-router';
import { Upload, BarChart3, Home, Search, ImageIcon } from 'lucide-react';

export function Header() {
  const location = useLocation();
  const navigate = useNavigate();

  const isActive = (path: string) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  // Pass fresh timestamp in state → new location.key each time → Gallery.useEffect([location.key]) refetches
  const goHome = (e: React.MouseEvent) => {
    e.preventDefault();
    navigate('/', { state: { t: Date.now() } });
  };

  const navItems = [
    { to: '/', label: 'Gallery', icon: Home, forceRefresh: true },
    { to: '/upload', label: 'Upload', icon: Upload, forceRefresh: false },
    { to: '/search', label: 'Tìm kiếm', icon: Search, forceRefresh: false },
    { to: '/comparison', label: 'So sánh', icon: BarChart3, forceRefresh: false },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-white/20 bg-white/80 backdrop-blur-xl shadow-sm">
      <div className="container mx-auto px-4">
        <div className="flex h-16 items-center justify-between">
          {/* Logo — always force refresh Gallery */}
          <a href="/" onClick={goHome} className="flex items-center gap-2 group cursor-pointer">
            <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-pink-500 to-rose-600 flex items-center justify-center shadow-md group-hover:shadow-pink-300 transition-shadow">
              <ImageIcon className="h-4 w-4 text-white" />
            </div>
            <span className="text-xl font-bold bg-gradient-to-r from-pink-600 to-rose-600 bg-clip-text text-transparent">
              MultimediaPin
            </span>
          </a>

          <nav className="flex items-center gap-1">
            {navItems.map(({ to, label, icon: Icon, forceRefresh }) => {
              const active = isActive(to);
              return forceRefresh ? (
                <a
                  key={to}
                  href={to}
                  onClick={goHome}
                  className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium transition-all duration-200 cursor-pointer
                    ${active
                      ? 'bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-md shadow-pink-200'
                      : 'text-gray-600 hover:bg-pink-50 hover:text-pink-600'
                    }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </a>
              ) : (
                <Link
                  key={to}
                  to={to}
                  className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium transition-all duration-200
                    ${active
                      ? 'bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-md shadow-pink-200'
                      : 'text-gray-600 hover:bg-pink-50 hover:text-pink-600'
                    }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>
    </header>
  );
}


