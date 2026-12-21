export interface NavItem {
  to: string
  label: string
  description: string
}

/** Each question adds its page here so it shows up in the header and on the home page. */
export const NAV_ITEMS: readonly NavItem[] = [
  {
    to: '/rooms',
    label: 'Room booking',
    description: "Pick a room and a day, see its schedule, and book or cancel meetings.",
  },
]
