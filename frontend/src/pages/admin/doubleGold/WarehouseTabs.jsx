import { NavLink } from 'react-router-dom';
import { Boxes, ReceiptText, Truck, Wallet } from 'lucide-react';

const TABS = [
  { to: '/admin/warehouse', label: 'Stock', icon: Boxes, end: true },
  { to: '/admin/warehouse/purchases', label: 'Purchase', icon: ReceiptText },
  { to: '/admin/suppliers', label: 'Supplier', icon: Truck },
  { to: '/admin/expenses', label: 'Expenses', icon: Wallet },
];

/** Tab bar shared by the warehouse pages, styled like the Settings tabs. */
export default function WarehouseTabs() {
  return (
    <ul className="nav settings-tabs mb-4" aria-label="Warehouse sections">
      {TABS.map(({ to, label, icon: Icon, end }) => (
        <li key={to} className="nav-item">
          <NavLink to={to} end={end} className={({ isActive }) => `nav-link btn-ic d-flex${isActive ? ' active' : ''}`}>
            <Icon size={16} aria-hidden="true" />
            {label}
          </NavLink>
        </li>
      ))}
    </ul>
  );
}
