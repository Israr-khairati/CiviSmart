import React, { useState, useEffect } from 'react';
import { LogOut, Menu, X } from 'lucide-react';
import BrandMark from './BrandMark';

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

  const renderSidebarBody = () => (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        padding: 'var(--space-4)',
        gap: 'var(--space-4)',
      }}
    >
      {/* Brand header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: 'var(--space-1) var(--space-2)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          <BrandMark size={22} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <span
              style={{
                fontSize: '16px',
                fontWeight: 600,
                lineHeight: 1,
                color: 'var(--text-primary)',
                letterSpacing: '-0.01em',
              }}
            >
              CiviSmart
            </span>
            {roleLabel && (
              <span
                style={{
                  fontSize: '12px',
                  lineHeight: 1.2,
                  color: 'var(--text-muted)',
                }}
              >
                {roleLabel}
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          className="cs-shell-close"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
        >
          <X size={16} strokeWidth={1.5} />
        </button>
      </div>

      {/* Navigation sections */}
      <nav aria-label="Workspace navigation" style={{ flex: 1, overflowY: 'auto' }}>
        {navSections.map((section, sIdx) => (
          <div
            key={section.label || sIdx}
            style={{
              marginTop: sIdx === 0 ? 'var(--space-2)' : 'var(--space-6)',
            }}
          >
            {section.label && (
              <div
                style={{
                  fontSize: '12px',
                  fontWeight: 500,
                  color: 'var(--text-muted)',
                  padding: '0 var(--space-2)',
                  marginBottom: 'var(--space-2)',
                }}
              >
                {section.label}
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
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
                    <span className="cs-nav-icon">
                      {Icon && <Icon size={16} strokeWidth={1.5} />}
                    </span>
                    <span className="cs-nav-label">{item.label}</span>
                    {typeof item.count === 'number' && item.count > 0 && (
                      <span className="cs-nav-count mono">{item.count}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer / Account */}
      <div
        style={{
          borderTop: '1px solid var(--border)',
          paddingTop: 'var(--space-3)',
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--space-2)',
        }}
      >
        {sidebarFooterExtra}

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-2)',
            padding: 'var(--space-2)',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border)',
          }}
        >
          <div
            aria-hidden="true"
            style={{
              width: '28px',
              height: '28px',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--accent-subtle)',
              color: 'var(--accent)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '12px',
              fontWeight: 600,
              flexShrink: 0,
            }}
          >
            {(userName || 'U').charAt(0).toUpperCase()}
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div
              style={{
                fontSize: '13px',
                fontWeight: 500,
                color: 'var(--text-primary)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {userName}
            </div>
            {userMeta && (
              <div
                className="mono"
                style={{
                  fontSize: '11px',
                  color: 'var(--text-muted)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {userMeta}
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="cs-nav-row"
          style={{ color: 'var(--text-secondary)' }}
        >
          <span className="cs-nav-icon">
            <LogOut size={16} strokeWidth={1.5} />
          </span>
          <span className="cs-nav-label">{logoutLabel}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="cs-shell">
      <style>{`
        .cs-shell {
          display: flex;
          min-height: 100vh;
          background-color: var(--bg-page);
          color: var(--text-primary);
        }
        .cs-sidebar {
          width: 256px;
          flex-shrink: 0;
          background-color: var(--bg-sidebar);
          border-right: 1px solid var(--border);
          position: sticky;
          top: 0;
          height: 100vh;
        }
        .cs-shell-main {
          flex: 1;
          min-width: 0;
          display: flex;
          flex-direction: column;
        }
        .cs-topbar {
          height: 56px;
          padding: 0 var(--space-8);
          border-bottom: 1px solid var(--border);
          background-color: var(--bg-page);
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: var(--space-4);
          position: sticky;
          top: 0;
          z-index: 40;
        }
        .cs-shell-content {
          width: 100%;
          max-width: 1440px;
          margin: 0 auto;
          padding: var(--space-6) var(--space-8) var(--space-12);
          flex: 1;
        }
        .cs-nav-row {
          width: 100%;
          height: 36px;
          padding: 0 var(--space-2);
          border: 1px solid transparent;
          border-radius: var(--radius-md);
          background-color: transparent;
          color: var(--text-secondary);
          font-size: 14px;
          font-weight: 400;
          display: flex;
          align-items: center;
          gap: 10px;
          text-align: left;
          transition:
            background-color var(--duration-fast) var(--ease-out),
            border-color var(--duration-fast) var(--ease-out),
            color var(--duration-fast) var(--ease-out);
        }
        .cs-nav-row:hover {
          background-color: rgba(22, 23, 26, 0.04);
          color: var(--text-primary);
        }
        .cs-nav-row.is-active {
          background-color: var(--bg-surface);
          border-color: var(--border);
          color: var(--text-primary);
          font-weight: 500;
          box-shadow: var(--shadow-xs);
        }
        .cs-nav-row.is-active .cs-nav-icon {
          color: var(--accent);
        }
        .cs-nav-icon {
          width: 16px;
          height: 16px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          color: var(--text-muted);
        }
        .cs-nav-label {
          flex: 1;
          min-width: 0;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .cs-nav-count {
          font-size: 12px;
          color: var(--text-muted);
        }
        .cs-mobile-trigger,
        .cs-shell-close {
          display: none;
          align-items: center;
          justify-content: center;
          width: 32px;
          height: 32px;
          border-radius: var(--radius-sm);
          border: 1px solid var(--border-strong);
          background-color: var(--bg-surface);
          color: var(--text-primary);
        }
        .cs-drawer-backdrop {
          display: none;
        }
        @media (max-width: 960px) {
          .cs-sidebar {
            position: fixed;
            left: 0;
            top: 0;
            bottom: 0;
            z-index: 1200;
            transform: translateX(-100%);
            transition: transform var(--duration-menu) var(--ease-out);
          }
          .cs-sidebar.is-open {
            transform: translateX(0);
          }
          .cs-drawer-backdrop.is-open {
            display: block;
            position: fixed;
            inset: 0;
            background-color: rgba(22, 23, 26, 0.35);
            z-index: 1100;
          }
          .cs-mobile-trigger,
          .cs-shell-close {
            display: inline-flex;
          }
          .cs-topbar {
            padding: 0 var(--space-4);
          }
          .cs-shell-content {
            padding: var(--space-5) var(--space-4) var(--space-10);
          }
        }
      `}</style>

      <div
        className={`cs-drawer-backdrop ${mobileOpen ? 'is-open' : ''}`}
        onClick={() => setMobileOpen(false)}
      />

      <aside className={`cs-sidebar ${mobileOpen ? 'is-open' : ''}`}>
        {renderSidebarBody()}
      </aside>

      <div className="cs-shell-main">
        <header className="cs-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', minWidth: 0 }}>
            <button
              type="button"
              className="cs-mobile-trigger"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={16} strokeWidth={1.5} />
            </button>
            <h1
              style={{
                fontSize: '15px',
                fontWeight: 500,
                color: 'var(--text-primary)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {pageTitle}
            </h1>
          </div>
          {topActions && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
              {topActions}
            </div>
          )}
        </header>

        <main className="cs-shell-content">{children}</main>
      </div>
    </div>
  );
};

export default AppShell;
