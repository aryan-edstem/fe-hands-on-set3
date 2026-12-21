export interface Room {
  id: string
  name: string
  capacity: number
}

export interface Booking {
  id: string
  /** A room id, or EXTERNAL_ROOM_ID for a personal calendar event outside our rooms. */
  roomId: string
  /** YYYY-MM-DD */
  date: string
  /** HH:MM, inclusive */
  start: string
  /** HH:MM, exclusive */
  end: string
  title: string
  attendees: string[]
}

export type NewBooking = Omit<Booking, 'id'>

export interface Person {
  email: string
  name: string
}

/** Bookings held outside our rooms (personal calendar events) use this room id. */
export const EXTERNAL_ROOM_ID = 'external'

export interface BookingApi {
  listRooms(): Promise<Room[]>
  listBookings(roomId: string, date: string): Promise<Booking[]>
  createBooking(input: NewBooking): Promise<Booking>
  cancelBooking(id: string): Promise<void>
  /** Everyone who can be invited. */
  listPeople(): Promise<Person[]>
  /** Every booking on `date` that includes any of `emails`, in rooms or elsewhere. They may overlap. */
  listBookingsForPeople(emails: readonly string[], date: string): Promise<Booking[]>
  /** Rooms with at least `minCapacity` seats that are free from `start` to `end` on `date`, smallest first. */
  findFreeRooms(date: string, start: string, end: string, minCapacity: number): Promise<Room[]>
}
