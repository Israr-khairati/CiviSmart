import React, { useEffect, useState } from 'react';
import { LogOut, Menu, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import BrandMark from './BrandMark';
import ThemeToggle from './ui/ThemeToggle';

const AppShell = ({
  roleLabel,
  userName,
  userMeta,
  navSections = [],
  activeKey,
  onSelectNav,
  pageTitle,
  topActions,
  sidebarFooterExtra,
  onLogout,
  logoutLabel = 'Log out',
  children,
}) => {
  const { t } = useTranslation();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleNavClick = (item) => {
    setMobileOpen(false);
    if (item.onClick) {
      item.onClick();
    } else if (onSelectNav) {
      onSelectNav(item.key);
    }
  };

  return (
    <div className="cs-shell">
      <button
        type="button"
        tabIndex={-1}
        className={`cs-drawer-backdrop ${mobileOpen ? 'is-open' : ''}`}
        onClick={() => setMobileOpen(false)}
        aria-label={t('close')}
      />

      <aside className={`cs-sidebar on-dark ${mobileOpen ? 'is-open' : ''}`}>
        <div className="cs-sidebar-body">
          <div className="cs-sidebar-brand">
            <div>
              <BrandMark size={38} />
              <div>
                <strong>CiviSmart</strong>
                {roleLabel && <span>{roleLabel}</span>}
              </div>
            </div>
            <button
              type="button"
              className="cs-shell-close"
              onClick={() => setMobileOpen(false)}
              aria-label={t('close')}
            >
              <X size={18} strokeWidth={1.8} />
            </button>
          </div>

          <nav aria-label={t('nav_portal')}>
            {navSections.map((section, sIdx) => (
              <React.Fragment key={section.label || sIdx}>
                {section.label && <div className="cs-nav-heading">{section.label}</div>}
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = item.key === activeKey;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handleNavClick(item)}
                      className={`cs-nav-row ${isActive ? 'is-active' : ''}`}
                      aria-current={isActive ? 'page' : undefined}
                    >
                      {Icon && <Icon size={19} strokeWidth={1.8} />}
                      <span className="cs-nav-label">{item.label}</span>
                      {typeof item.count === 'number' && item.count > 0 && (
                        <span className="cs-nav-count tabular-nums">{item.count}</span>
                      )}
                    </button>
                  );
                })}
              </React.Fragment>
            ))}
          </nav>

          <div className="cs-sidebar-foot">
            {sidebarFooterExtra}
            <div className="cs-account">
              <span className="cs-avatar" aria-hidden="true">
                {(userName || 'U').charAt(0).toUpperCase()}
              </span>
              <div>
                <strong>{userName}</strong>
                {userMeta && <span>{userMeta}</span>}
              </div>
            </div>
            <button type="button" onClick={onLogout} className="cs-nav-row">
              <LogOut size={19} strokeWidth={1.8} />
              <span className="cs-nav-label">{logoutLabel}</span>
            </button>
          </div>
        </div>
      </aside>

      <div className="cs-shell-main">
        <header className="cs-topbar">
          <div className="cs-topbar-side">
            <button
              type="button"
              className="cs-mobile-trigger"
              onClick={() => setMobileOpen(true)}
              aria-label={t('open_menu')}
            >
              <Menu size={20} strokeWidth={1.8} />
            </button>
            <h1>{pageTitle}</h1>
          </div>
          <div className="cs-topbar-side">
            <ThemeToggle />
            {topActions}
          </div>
        </header>

        <main className="cs-shell-content">
          <div key={activeKey} className="cs-view">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
};

export default AppShell;
