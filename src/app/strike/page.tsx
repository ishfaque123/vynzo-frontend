import { Suspense } from 'react';
import StrikePage from './StrikePage';

export const metadata = {
  title: 'Daily Strike | Frianzo',
  description: 'Claim Coins every day and Boost your posts.',
};

export default function StrikeRoute() {
  return (
    <Suspense fallback={null}>
      <StrikePage />
    </Suspense>
  );
}
