using System;
namespace MMTools.AccViewLink {
 // Accessed only on the Navisworks UI thread. A new lease invalidates queued updates.
 public sealed class SyncLease {
  public string Id,Direction;
  public bool IncludeSection,BaselineCaptured;
  DateTime expires;
  public bool Active {get{if(Id!=null&&DateTime.UtcNow>=expires)Clear();return Id!=null;}}
  public string Start(string direction,bool section){
   if(direction!="navis"&&direction!="acc")throw new Exception("Invalid controller.");
   if(Active)throw new Exception("Another panel is synchronizing this Navisworks session. Stop it first.");
   Id=Guid.NewGuid().ToString("N");Direction=direction;IncludeSection=section;BaselineCaptured=false;Touch();return Id;
  }
  public bool Accept(string id,string direction){if(!Active||Id!=id||Direction!=direction)return false;Touch();return true;}
  // A validated lookup may occupy the UI thread beyond the idle lease duration.
  // No other controller can run on that thread during the lookup.
  public void CompleteWork(string id){if(Id==id)Touch();}
  public string Update(string id,bool section){if(!Active||Id!=id)throw new Exception("Sync ownership changed. Select the controller again.");IncludeSection=section;Id=Guid.NewGuid().ToString("N");Touch();return Id;}
  void Touch(){expires=DateTime.UtcNow.AddSeconds(6);}
  public void Stop(string id){if(Id==id)Clear();}
  public void Clear(){Id=null;Direction=null;BaselineCaptured=false;}
 }
 public sealed class SyncRequest {public string direction,id;public bool includeSection;}
}
