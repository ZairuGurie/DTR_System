export type User = {
  id: number
  name: string
  role: 'intern' | 'personnel'
  active: boolean
}

export const users: User[] = [
    { id: 2022304655, name: 'John Doe', role: 'personnel', active: true },
    { id: 2022304653, name: 'Annriza Lam', role: 'intern', active: true },
    { id: 2022304654, name: 'Carl Partrick Daguinotas', role: 'intern', active: false },
    { id: 2022304659, name: 'Zail Gray B. Bacor', role: 'intern', active: true },
]
