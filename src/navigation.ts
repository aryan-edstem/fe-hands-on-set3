export interface NavItem {
  to: string
  label: string
  description: string
}

/** Each question adds its page here so it shows up in the header and on the home page. */
export const NAV_ITEMS: readonly NavItem[] = []
