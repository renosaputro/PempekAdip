import { Link, useLocation } from "react-router-dom";

/** Link internal menggunakan React Router agar navigasi instan dan selalu responsif. */
export default function TLink({ to, children, className = "", onClick, activeClassName = "", ...rest }) {
  const { pathname } = useLocation();
  const active = pathname === to;

  return (
    <Link
      to={to}
      onClick={(e) => {
        if (onClick) onClick(e);
        window.scrollTo(0, 0);
      }}
      className={`${className} ${active ? activeClassName : ""}`}
      aria-current={active ? "page" : undefined}
      {...rest}
    >
      {children}
    </Link>
  );
}
