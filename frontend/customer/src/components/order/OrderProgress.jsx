import React from 'react';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';
import payImage from '../../assets/order-step-pay.svg';
import workingImage from '../../assets/order-step-working.svg';
import doneImage from '../../assets/order-step-done.svg';
import { orderGroup, paymentName } from '../../utils/order-format.js';

// The way of an order in the three steps of the list of orders: payment/receipt of order, in progress, done.
// Follows orderGroup so COD orders and custom statuses saved by the external back-office program match the badge.
const groupStep = { pay: 0, doing: 1, done: 2 };

export function OrderProgress({ order }) {
  const { t } = useTranslation();
  const group = orderGroup(order);
  if (group === 'cancelled') return <p className="order-progress-cancelled" role="status">{t('orderProgress.cancelled')}</p>;
  const at = group !== null ? groupStep[group] : 1;
  const firstLabel = order.payment === 'M'
    ? t('orderProgress.ordered')
    : t(at > 0 ? 'orderProgress.paid' : 'orderProgress.pay');
  const middleLabel = order.status === '2'
    ? t('orderStatus.preparingReceipt')
    : group === null && order.statusName
      ? order.statusName
      : t('orderProgress.working');
  const steps = [
    { label: firstLabel, note: paymentName(order.payment), image: payImage },
    { label: middleLabel, note: null, image: workingImage },
    { label: t('orderProgress.done'), note: null, image: doneImage },
  ].map((step, index) => ({ ...step, state: index < at || (index === at && at === 2) ? 'done' : index === at ? 'current' : 'todo' }));
  return <ol className="order-progress" aria-label={t('orderProgress.label')}>
    {steps.map((step, index) => <li key={index} className="order-progress-step" data-state={step.state} aria-current={step.state === 'current' ? 'step' : undefined}>
      <span className="order-progress-dot" aria-hidden="true"><img src={step.image} alt="" width="64" height="64" />{step.state === 'done' && <Check />}</span>
      <span className="order-progress-text"><strong>{step.label}</strong>{step.note && <small>{step.note}</small>}</span>
    </li>)}
  </ol>;
}
