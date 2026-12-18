/* Faux Supabase en mémoire (tests uniquement) : auth + tables avec RLS simulée + RPC save_user_data */
(function(){
  const DB=window.__MOCKDB=window.__MOCKDB||{users:[],profiles:{},user_data:{}};
  let session=null;const listeners=[];let n=0;
  const emit=(ev,s)=>listeners.forEach(f=>f(ev,s));
  const uidOf=()=>session&&session.user.id;
  function chain(table){
    const q={filters:[],op:'select',payload:null};
    const api={
      select(){q.op=q.op==='select'?'select':q.op;return api},
      eq(k,v){q.filters.push([k,v]);return api},
      insert(p){q.op='insert';q.payload=p;return api},
      update(p){q.op='update';q.payload=p;return api},
      maybeSingle(){return run(true)},
      then(res,rej){return run(false).then(res,rej)}
    };
    async function run(single){
      if(!session)return {data:null,error:{message:'permission denied (anon)'}};
      const me=uidOf(),key=table==='profiles'?'id':'user_id';
      const store=DB[table];
      // RLS : seule la ligne dont la clé == auth.uid() est visible/modifiable
      const wantsOther=q.filters.some(f=>f[0]===key&&f[1]!==me);
      if(q.op==='select'){const row=(!wantsOther&&store[me])||null;return {data:row,error:null}}
      if(q.op==='insert'){if(q.payload[key]!==me)return {data:null,error:{message:'new row violates row-level security policy'}};store[me]=Object.assign({},q.payload);return {data:null,error:null}}
      if(q.op==='update'){if(wantsOther||!store[me])return {data:null,error:null};Object.assign(store[me],q.payload);return {data:null,error:null}}
    }
    return api;
  }
  window.supabase={createClient(){return {
    auth:{
      onAuthStateChange(f){listeners.push(f);return {data:{subscription:{unsubscribe(){}}}}},
      async getSession(){return {data:{session}}},
      async signUp({email,password,options}){
        if(DB.users.some(u=>u.email===email))return {data:{user:{identities:[]},session:null},error:null};
        const user={id:'u'+(++DB.__n||(DB.__n=1)),email,password,user_metadata:(options&&options.data)||{},identities:[{}]};DB.users.push(user);
        if(window.__MOCK_CONFIRM){return {data:{user,session:null},error:null}}
        session={user};setTimeout(()=>emit('SIGNED_IN',session),0);return {data:{user,session},error:null}},
      async signInWithPassword({email,password}){
        const u=DB.users.find(u=>u.email===email&&u.password===password);
        if(!u)return {data:{},error:{message:'Invalid login credentials'}};
        session={user:u};setTimeout(()=>emit('SIGNED_IN',session),0);return {data:{user:u,session},error:null}},
      async signOut(){session=null;setTimeout(()=>emit('SIGNED_OUT',null),0);return {error:null}},
      async resetPasswordForEmail(email){window.__resetFor=email;return {error:null}},
      async updateUser({password}){const u=DB.users.find(u=>u.id===uidOf());if(u)u.password=password;return {data:{},error:null}}
    },
    from:chain,
    async rpc(fn,args){
      if(!session)return {data:null,error:{message:'not authenticated'}};
      const me=uidOf(),row=DB.user_data[me];
      if(window.__MOCK_OFFLINE)return {data:null,error:{message:'Failed to fetch'}};
      if(!row){DB.user_data[me]={user_id:me,data:args.p_data,version:1};return {data:{ok:true,version:1},error:null}}
      if(row.version!==args.p_expected_version)return {data:{ok:false,version:row.version,data:row.data},error:null};
      row.data=JSON.parse(JSON.stringify(args.p_data));row.version++;return {data:{ok:true,version:row.version},error:null}
    }
  }}};
})();
