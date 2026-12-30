import FaqAccordionBlock from './FaqAccordionBlock';

export const config = {
  components: {
    Heading: {
      fields: { text: { type: 'text' } },
      defaultProps: { text: 'New heading' },
      render: ({ text }) => <h2 style={{ fontSize: 26, fontWeight: 700, paddingBlock: 12 }}>{text}</h2>,
    },
    Paragraph: {
      fields: { text: { type: 'textarea' } },
      defaultProps: { text: 'Add a study tip here.' },
      render: ({ text }) => <p style={{ whiteSpace: 'pre-wrap', lineHeight: 1.8, paddingBlock: 8 }}>{text}</p>,
    },
    FAQ: {
      fields: {
        items: {
          type: 'array',
          arrayFields: { question: { type: 'text' }, answer: { type: 'textarea' } },
          defaultItemProps: { question: 'New question', answer: 'Write an answer.' },
        },
      },
      defaultProps: { items: [{ question: 'New question', answer: 'Write an answer.' }] },
      render: FaqAccordionBlock,
    },
  },
};
