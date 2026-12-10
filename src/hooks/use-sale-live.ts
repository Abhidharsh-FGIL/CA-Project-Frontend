import { useQuery } from '@tanstack/react-query';
import { publicApi } from '@/lib/api';
import { offeredPlans, planOffer, plansFromApi } from '@/lib/plans';
import type { SubscriptionPlanInfo } from '@/data/userPortalSampleData';

/** Whether a plan on sale has its offer on in either cycle: a discount price or a line of offer text. */
export function planOnSale(plan: SubscriptionPlanInfo): boolean {
  return (['monthly', 'yearly'] as const).some(cycle => {
    const offer = planOffer(plan, cycle);
    return offer.offerPrice !== null || !!offer.text;
  });
}

/**
 * Whether any plan's sale is live — what the "Sale is live" tag on the Plans / Pricing link of every page shows.
 *
 * Reads the public plans list under the landing page's own key, so a page that already has it asks nothing more.
 * False while loading or when the list cannot be read: no tag rather than a wrong one.
 */
export function useSaleLive(): boolean {
  const { data } = useQuery({
    queryKey: ['landing', 'plans'],
    queryFn: async () => plansFromApi(await publicApi.get<unknown>('/api/v1/user/subscription/plans')),
    staleTime: 10 * 60 * 1000,
    retry: 1,
  });
  return !!data && offeredPlans(data).some(planOnSale);
}
