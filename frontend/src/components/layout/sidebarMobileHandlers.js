/**
 * Mobile drawer click helpers — backdrop (scrim) closes; panel stops propagation;
 * nav links close explicitly.
 */
export function createSidebarMobileHandlers(closeMobile) {
  const stopPanelClick = (e) => {
    e.stopPropagation();
  };

  const handleNavClick = (e) => {
    e.stopPropagation();
    closeMobile();
  };

  /** Expandable row navigates programmatically (no click event). */
  const handleNavNavigate = () => {
    closeMobile();
  };

  return { stopPanelClick, handleNavClick, handleNavNavigate };
}
