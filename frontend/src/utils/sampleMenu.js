/** Sample menu data for admin previews (Customize, Settings > Profile). */
export const SAMPLE_CATEGORIES = [
  {
    id: 1,
    name: 'Popular',
    items: [
      { id: 1, name: 'Signature item', description: 'A short description shows here so you can judge spacing.', price: '12.50', image_url: null, is_featured: true },
      { id: 2, name: 'Customer favourite', description: 'Another example item with a longer description to check wrapping on small screens.', price: '8.00', image_url: null, is_featured: false },
    ],
  },
  {
    id: 2,
    name: 'More',
    items: [
      { id: 3, name: 'Everyday item', description: 'Simple and tidy.', price: '4.75', image_url: null, is_featured: false },
      { id: 4, name: 'Special', description: 'Limited time.', price: '15.00', image_url: null, is_featured: false },
    ],
  },
];
