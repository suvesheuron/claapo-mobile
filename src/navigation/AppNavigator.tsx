import React from 'react';
import { useAuthStore } from '../stores/authStore';
import IndividualTabs from './IndividualTabs';
import CompanyTabs from './CompanyTabs';
import VendorTabs from './VendorTabs';
import AdminTabs from './AdminTabs';

export default function AppNavigator() {
  const user = useAuthStore((s) => s.user);
  const role = user?.role;

  switch (role) {
    case 'company':
      return <CompanyTabs />;
    case 'vendor':
      return <VendorTabs />;
    case 'admin':
      return <AdminTabs />;
    case 'individual':
    default:
      return <IndividualTabs />;
  }
}
