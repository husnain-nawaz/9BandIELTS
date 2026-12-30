import { tracks } from '../frontend/src/data/ielts.js';

const publish = ['Draft', 'Published'];
const enabled = ['Active', 'Paused'];
const body = { key: 'body', label: 'Content', type: 'textarea' };
const email = { key: 'email', label: 'Email', type: 'email' };
const inbox = {
  item: 'message', label: 'Subject', statuses: ['Open', 'In progress', 'Resolved'],
  fields: [email, { ...body, label: 'Message' }, { key: 'reply', label: 'Staff notes', type: 'textarea', optional: true }],
};
const content = { label: 'Title', statuses: publish, fields: [body] };

export const recordTypes = {
  questions: {
    item: 'question', label: 'Title', statuses: publish,
    fields: [
      { ...body, label: 'Prompt or study material' },
      { key: 'answer', label: 'Sample answer', type: 'textarea', optional: true },
    ],
  },
  users: { item: 'user', label: 'Name', statuses: ['Active', 'Suspended'], fields: [email] },
  roles: { item: 'role', label: 'Role name' },
  pages: { ...content, item: 'page' },
  blog: { ...content, item: 'post' },
  jobs: { ...content, item: 'job', label: 'Job title' },
  promotions: { item: 'promotion', label: 'Announcement text', statuses: publish },
  'sidebar-banners': { item: 'banner', label: 'Dashboard message', statuses: publish },
  'dashboard-content': {
    item: 'video', label: 'Title', statuses: publish,
    fields: [{ key: 'link', label: 'Video link (https)', type: 'url' }, { ...body, label: 'Description' }],
  },
  referrals: { item: 'referral', label: 'Referral code', fields: [email], statuses: ['Pending', 'Redeemed'] },
  payments: {
    item: 'payment', label: 'Reference', statuses: ['Pending', 'Paid', 'Refunded'],
    fields: [email, { key: 'amount', label: 'Amount (PKR)', type: 'number', min: 1 }],
  },
  vouchers: { item: 'voucher', label: 'Practice voucher code', statuses: ['Available', 'Redeemed', 'Expired'] },
  discounts: {
    item: 'discount', label: 'Code', statuses: enabled,
    fields: [{ key: 'percent', label: 'Discount (%)', type: 'number', min: 1, max: 100 }],
  },
  support: { ...inbox, item: 'ticket' },
  'contact-us': inbox,
  'mock-tests': {
    ...content, item: 'mock test', fields: [{ key: 'track', label: 'IELTS track', options: tracks }, { ...body, label: 'Instructions' }],
  },
};
