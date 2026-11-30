import React from 'react';
import { Navigate } from 'react-router-dom';

/**
 * Legacy route compatibility: Supplements schedule now lives inside the Diet tab
 * with a frosted segmented switcher between Diet Plan & Supplements.
 */
export default function MemberCustomTab() {
  return <Navigate to="/app/diet?tab=supplements" replace />;
}
