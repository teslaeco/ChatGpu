// All rosters live in memory. A failed import or split leaves every group intact.
export function createGroups(limit) {
  const empty = index => ({name:'Grupa '+(index+1), people:new Map()})
  let groups = [empty(0)], size = limit
  const all = () => groups.flatMap(group => [...group.people.values()])
  const total = () => groups.reduce((sum,g)=>sum+g.people.size,0)
  function split(number, perGroup) {
    if (!Number.isInteger(number) || !Number.isInteger(perGroup) || number < 1 || perGroup < 1 || number*perGroup > limit)
      return 'Wpisz dodatnie liczby całkowite. Łącznie grupy mogą mieć do '+limit+' miejsc.'
    if (number*perGroup < total()) return 'Za mało miejsc dla obecnej listy. Zwiększ liczbę lub wielkość grup.'
    const next = Array.from({length:number},(_,i)=>empty(i))
    all().forEach((person,index)=>{
      const copy = {...person}
      delete copy.badge
      next[Math.floor(index/perGroup)].people.set(copy.email,copy)
    })
    groups=next
    size=perGroup
    return ''
  }
  function add(batch, index, distribute) {
    if (batch.length+total() > size*groups.length)
      return 'Za mało miejsc. Zmień podział na grupy lub zmniejsz listę. Limit wynosi '+limit+' osób.'
    if (!distribute && groups[index].people.size+batch.length>size)
      return 'Brakuje miejsc w tej grupie. Wybierz inną grupę.'
    const used=new Set(all().map(p=>p.email))
    for(const person of batch){
      if(used.has(person.email))return 'Powtórzony adres e-mail. Lista pozostała bez zmian.'
      used.add(person.email)
    }
    let cursor=index
    for(const person of batch){
      while(groups[cursor].people.size===size)cursor=(cursor+1)%groups.length
      groups[cursor].people.set(person.email,person)
    }
    return ''
  }
  return {get groups(){return groups},get size(){return size},total,split,add}
}
