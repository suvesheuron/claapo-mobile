import React from 'react';
import Badge from './Badge';

type BookingStatus =
  | 'pending'
  | 'accepted'
  | 'declined'
  | 'completed'
  | 'locked'
  | 'cancelled'
  | 'expired'
  | 'cancel_requested';

type BadgeVariant = 'primary' | 'success' | 'warning' | 'error' | 'neutral' | 'info';

const statusVariantMap: Record<BookingStatus, BadgeVariant> = {
  pending: 'warning',
  accepted: 'success',
  declined: 'error',
  completed: 'info',
  locked: 'info',
  cancelled: 'neutral',
  expired: 'neutral',
  cancel_requested: 'warning',
};

const statusLabelMap: Record<BookingStatus, string> = {
  pending: 'Pending',
  accepted: 'Accepted',
  declined: 'Declined',
  completed: 'Completed',
  locked: 'Locked',
  cancelled: 'Cancelled',
  expired: 'Expired',
  cancel_requested: 'Cancel Requested',
};

interface StatusBadgeProps {
  status: string;
}

const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  const normalizedStatus = status.toLowerCase().replace(/\s+/g, '_') as BookingStatus;
  const variant = statusVariantMap[normalizedStatus] || 'neutral';
  const label = statusLabelMap[normalizedStatus] || status;

  return <Badge text={label} variant={variant} />;
};

export default StatusBadge;
