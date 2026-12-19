import { formatDistance } from '@/lib/distances'
import type { FunctionalComponent } from 'vue'

export const DistanceDisplay: FunctionalComponent<{ distance: number, suffix?: string }> = ({ distance, suffix = '' }) => (
  <span class="font-monospace">{formatDistance(distance)}{suffix}</span>
)