import test from 'node:test'
import assert from 'node:assert/strict'
import { createGroups } from './public/groups.mjs'
const members = (n,offset=0)=>Array.from({length:n},(_,i)=>({email:'osoba'+(i+offset)+'@example.test'}))
test('1000 people can be split after import or assigned as they arrive',()=>{
  for(const before of [false,true]){
    const plan=createGroups(2500)
    if(before) assert.equal(plan.add(members(1000),0,true),'')
    assert.equal(plan.split(10,100),'')
    if(!before)assert.equal(plan.add(members(1000),0,true),'')
    assert.equal(plan.total(),1000)
    plan.groups.forEach((g,i)=>{
      assert.equal(g.people.size,100)
      assert(g.people.has('osoba'+(i*100)+'@example.test'))
    })
  }
})
test('Manual entry stays in the active group, bulk import wraps, rejected batches are atomic',()=>{
  const plan=createGroups(2500)
  plan.split(3,2)
  plan.add(members(1),2,false)
  assert.match(plan.add(members(2,1),2,false),/miejsc/)
  assert.equal(plan.add(members(3,1),2,true),'')
  assert.deepEqual(plan.groups.map(g=>g.people.size),[2,0,2])
  assert.match(plan.add([members(1,4)[0],members(1)[0]],1,true),/Powtórzony/)
  assert.match(plan.add(members(3,9),1,true),/miejsc/)
  for(const [n,k] of [[1,3],[2.3,5],[0,20],[25,101],[NaN,4]]) assert(plan.split(n,k))
  assert.equal(plan.total(),4)
  assert.equal(plan.groups.length,3)
  assert.equal(plan.groups[1].people.size,0)
})
