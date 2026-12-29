import React from 'react'
import {Head} from '../components/UI'
import People from '../components/People'
import {ListingTable} from '../components/ListingTable'

export function Approvals({compact=false}){
  return <>{!compact&&<Head title="Account approvals" sub="Confirm employer identity or faculty department before granting access."/>}<People compact={compact}/></>
}
export function Moderation(){
  return <><Head title="Listing review" sub="Review eligibility and posting details before publication."/><ListingTable/></>
}
