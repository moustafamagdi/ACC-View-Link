using System;using System.Reflection;using MMTools.AccViewLink;
class SyncLeaseTests {
 static void Expire(SyncLease lease){typeof(SyncLease).GetField("expires",BindingFlags.NonPublic|BindingFlags.Instance).SetValue(lease,DateTime.UtcNow.AddSeconds(-1));}
 static int Main(){var lease=new SyncLease();string id=lease.Start("acc",true);Expire(lease);lease.CompleteWork(id);if(!lease.Accept(id,"acc"))throw new Exception("Accepted long work lost ownership");lease.Stop(id);lease.CompleteWork(id);if(lease.Active)throw new Exception("Stopped owner revived");id=lease.Start("navis",true);string next=lease.Update(id,false);Expire(lease);lease.CompleteWork(id);if(lease.Active)throw new Exception("Old owner renewed new lease");id=lease.Start("acc",false);Expire(lease);if(lease.Accept(id,"acc"))throw new Exception("Idle expired lease accepted");Console.WriteLine("PASS: accepted-work renewal, stop, stale owner and idle expiry.");return 0;}
}
