import React from 'react';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';
import workingImage from '../../assets/order-step-working.svg';
import doneImage from '../../assets/order-step-done.svg';
import { orderGroup } from '../../utils/order-format.js';

// The way of an order in two steps: in progress, done.
// Follows orderGroup so custom statuses saved by the external back-office program match the badge.
export function OrderProgress({ order }) {
  const { t } = useTranslation();
  const group = orderGroup(order);
  if (group === 'cancelled') return <p className="order-progress-cancelled" role="status">{t('orderProgress.cancelled')}</p>;
  const at = group === 'done' ? 1 : 0;
  const workingLabel = order.status === '2'
    ? t('orderStatus.preparingReceipt')
    : group === null && order.statusName
      ? order.statusName
      : t('orderProgress.working');
  const steps = [
    { label: workingLabel, image: workingImage },
    { label: t('orderProgress.done'), image: doneImage },
  ].map((step, index) => ({ ...step, state: index < at || (index === at && at === 1) ? 'done' : index === at ? 'current' : 'todo' }));
  return <ol className="order-progress" aria-label={t('orderProgress.label')}>
    {steps.map((step, index) => <li key={index} className="order-progress-step" data-state={step.state} aria-current={step.state === 'current' ? 'step' : undefined}>
      <span className="order-progress-dot" aria-hidden="true"><img src={step.image} alt="" width="64" height="64" />{step.state === 'done' && <Check />}</span>
      <span className="order-progress-text"><strong>{step.label}</strong></span>
    </li>)}
  </ol>;
}
