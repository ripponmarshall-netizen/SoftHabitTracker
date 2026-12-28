const css='<style>::-webkit-scrollbar{display:none}</style></head>'
const F=[
 ['A',1,['scene=morning&theme=light','scene=both&sheet=habit&theme=light','scene=both&sheet=note&theme=light','scene=morning&sheet=me&theme=light']],
 ['B',1,['scene=quiet&theme=light','scene=break&theme=light','scene=new&theme=light','scene=morning&sheet=add&theme=dark']],
 ['1a',2,['scene=morning&theme=light','scene=both&theme=dark'],0],['1b',2,['scene=morning&theme=light','scene=both&theme=dark'],696],
 ['2a',2,['scene=both&tab=together&theme=light','scene=morning&sheet=checkin&theme=light'],0],['2b',2,['scene=both&tab=together&theme=light','scene=morning&sheet=checkin&theme=light'],696],
]
let last=Date.now(),n=0,box=document.getElementById('r')
async function next(){if(n%F.length===0&&n&&Date.now()-last>150000){last=Date.now();const c=await get('bundle.html');if(c.length>50000)code=c}const [id,z,list,y=0]=F[n++%F.length];box.innerHTML='';list.forEach((q,i)=>{const f=document.createElement('iframe');f.style.cssText=`position:absolute;border:0;width:390px;height:844px;transform-origin:0 0;top:${-y}px;left:${i*(390*z+20)}px;transform:scale(${z})`;f.srcdoc=code.replace('</head>',css).split('location.search').join(JSON.stringify('?'+q));box.append(f)});document.getElementById('o').textContent=id}
setInterval(next,10000);next()
