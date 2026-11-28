import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import Button from '../../components/common/Buttons';
import { cx } from '../../components/common/shared/styleProps';
import { useAuth } from '../auth/useAuth';
import { ADMIN_MODULES } from '../adminModules';
import { ACTIONS } from '../constants';

/**
 * Sidebar (the modules this user can view) + top bar + the module page.
 * On small screens the sidebar becomes a slide-in menu.
 */
const AdminLayout = () => {
  const { user, can, logout } = useAuth();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const modules = ADMIN_MODULES.filter((module) => can(module.code, ACTIONS.VIEW));

  const nav = (
    <nav className="flex flex-col gap-1 p-3" aria-label="Admin modules">
      {modules.map((module) => (
        <NavLink
          key={module.code}
          to={module.path}
          onClick={() => setIsMenuOpen(false)}
          className={({ isActive }) =>
            cx(
              'flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
              isActive ? 'bg-blue-50 text-blue-700' : 'text-gray-700 hover:bg-gray-100',
            )
          }
        >
          <span aria-hidden="true">{module.icon}</span>
          {module.label}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-gray-200 bg-white px-4">
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            isIconOnly
            ariaLabel="Open menu"
            className="md:hidden"
            onClick={() => setIsMenuOpen(true)}
          >
            ☰
          </Button>
          <span className="font-semibold text-gray-900">Admin panel</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden sm:inline text-sm text-gray-600">
            {user?.name}
            {user?.roleName ? ` · ${user.roleName}` : user?.isOwner ? ' · Owner' : ''}
          </span>
          <Button variant="outline" size="sm" onClick={logout}>
            Log out
          </Button>
        </div>
      </header>

      <div className="flex">
        <aside className="hidden md:block w-56 shrink-0 border-r border-gray-200 bg-white min-h-[calc(100vh-3.5rem)]">{nav}</aside>

        {isMenuOpen && (
          <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true" aria-label="Menu">
            <div className="absolute inset-0 bg-black/40" onClick={() => setIsMenuOpen(false)} />
            <aside className="absolute left-0 top-0 h-full w-64 bg-white shadow-xl">
              <div className="flex h-14 items-center justify-between border-b border-gray-200 px-4">
                <span className="font-semibold">Menu</span>
                <Button variant="ghost" size="sm" isIconOnly ariaLabel="Close menu" onClick={() => setIsMenuOpen(false)}>
                  ✕
                </Button>
              </div>
              {nav}
            </aside>
          </div>
        )}

        <main className="min-w-0 flex-1 p-4 md:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
