import './AppLogo.css';

/**
 * TUNR / EPUB Studio brand mark from /public/Epub.png
 */
export default function AppLogo({ size = 36, className = '', alt = 'TUNR EPUB Studio' }) {
  return (
    <img
      src="/Epub.png?v=2"
      alt={alt}
      width={size}
      height={size}
      className={`app-logo${className ? ` ${className}` : ''}`}
      draggable={false}
    />
  );
}
