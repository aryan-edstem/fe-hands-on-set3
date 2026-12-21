export interface Room {
  id: string
  name: string
  capacity: number
}

export interface Booking {
  id: string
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

export interface BookingApi {
  listRooms(): Promise<Room[]>
  listBookings(roomId: string, date: string): Promise<Booking[]>
  createBooking(input: NewBooking): Promise<Booking>
  cancelBooking(id: string): Promise<void>
}
