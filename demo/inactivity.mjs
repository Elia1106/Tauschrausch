// Reine Entscheidungshilfe für den Probelauf, ohne Zustellung oder Löschzugriff.
export function lifecycle({lastActive,warning,openDeal,report},now,{inactiveDays,graceDays}){
 if(![inactiveDays,graceDays].every(n=>Number.isInteger(n)&&n>0))throw Error('Fristen fehlen')
 if(openDeal||report)return 'geschützt'
 if(now-lastActive<inactiveDays*86400000)return 'aktiv'
 if(!warning||warning<lastActive)return 'vorwarnen'
 return now-warning<graceDays*86400000?'Schonfrist':'Anonymisierung prüfen'
}
