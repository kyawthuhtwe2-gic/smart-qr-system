import { NavLink } from 'react-router-dom';
import { Boxes, ReceiptText, Truck } from 'lucide-react';
import useRolePath from '../../../hooks/useRolePath';

const TABS = [
  { to: '/warehouse', label: 'Stock', icon: Boxes, end: true },
  { to: '/warehouse/purchases', label: 'Purchase', icon: ReceiptText },
  { to: '/suppliers', label: 'Supplier', icon: Truck },
];

/** Tab bar shared by the warehouse pages, styled like the Settings tabs. */
export default function WarehouseTabs() {
  const rolePath = useRolePath();

  return (
    <ul className="nav settings-tabs mb-4" aria-label="Warehouse sections">
      {TABS.map(({ to, label, icon: Icon, end }) => (
        <li key={to} className="nav-item">
          <NavLink to={rolePath(to)} end={end} className={({ isActive }) => `nav-link btn-ic d-flex${isActive ? ' active' : ''}`}>
            <Icon size={16} aria-hidden="true" />
            {label}
          </NavLink>
        </li>
      ))}
    </ul>
  );
}
