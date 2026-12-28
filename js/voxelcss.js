/* voxel.css v1.1.0 by Hunter Larco (MIT) - unminified build from src/ (interfaces + core).
   The published dist/voxelcss.js has a broken Voxel.removeFromScene; src/ is used instead. */
(function(){
  
  if(!window.voxelcss) window.voxelcss = {};
  if(!window.voxelcss.interfaces) window.voxelcss.interfaces = {};
  
  function EventListener(obj){
    var self = obj || new Function();
    
    
    var listeners = {};
    

    function AddEventListener(event_name, funct){
      event_name = 'on'+event_name;
      if(typeof funct != 'function') return;
      if(!listeners[event_name]) listeners[event_name] = [];
      if(listeners[event_name].indexOf(funct) > -1) return;
      listeners[event_name].push(funct);
    }
    function RemoveEventListener(event_name, funct){
      event_name = 'on'+event_name;
      if(!listeners[event_name]) return;
      listeners[event_name].splice(listeners[event_name].indexOf(funct), 1);
    }
    function TriggerEvent(event_name, event){
      event_name = 'on'+event_name;
      var listener_array = listeners[event_name];
      if(!listener_array) return;
      for(var i=0,listener; listener=listener_array[i++];)
        listener(event);
    }
    
    
    self.addEventListener = AddEventListener;
    self.removeEventListener = RemoveEventListener;
    self.triggerEvent = TriggerEvent;
    
    
    return self;
  }
  
  voxelcss.interfaces.EventListener = EventListener;
  
})();(function(){
  
  if(!window.voxelcss) window.voxelcss = {};
  if(!window.voxelcss.interfaces) window.voxelcss.interfaces = {};
  
  // EVENTS
  //   onmove
  function Positioned(obj){
    var self = obj || new Function();
    
    
    var position = {x:0, y:0, z:0};
    var canTriggerEvent = true;
    

    function SetPosition(x, y, z){
      canTriggerEvent = false;
      var old = {
        x: SetPositionX(x),
        y: SetPositionY(y),
        z: SetPositionZ(z)
      }
      
      canTriggerEvent = true;
      self.triggerEvent('move');
      return old;
    }
    function SetPositionX(x){
      if(x === undefined || typeof x != 'number') 
        return position.x;
      
      var old = position.x;
      position.x = x;
      
      if (canTriggerEvent) self.triggerEvent('move');
      return old;
    }
    function SetPositionY(y){
      if(y === undefined || typeof y != 'number') 
        return position.y;
      
      var old = position.y;
      position.y = y;
      
      if (canTriggerEvent) self.triggerEvent('move');
      return old;
    }
    function SetPositionZ(z){
      if(z === undefined || typeof z != 'number') 
        return position.z;
      
      var old = position.z;
      position.z = z;
      
      if (canTriggerEvent) self.triggerEvent('move');
      return old;
    }
    
    function Translate(x, y, z){
      canTriggerEvent = false;
      var old = {
        x: TranslateX(x),
        y: TranslateY(y),
        z: TranslateZ(z)
      }
      
      canTriggerEvent = true;
      self.triggerEvent('move');
      return old;
    }
    function TranslateX(x){
      if(x === undefined || typeof x != 'number') 
        return position.x;
      
      return SetPositionX(x + position.x);
    }
    function TranslateY(y){
      if(y === undefined || typeof y != 'number') 
        return position.y;
      
      return SetPositionY(y + position.y);
    }
    function TranslateZ(z){
      if(z === undefined || typeof z != 'number') 
        return position.z;
      
      return SetPositionZ(z + position.z);
    }
    
    function GetPosition(){
      return {
        x: position.x,
        y: position.y,
        z: position.z
      };
    }
    function GetPositionX(){
      return position.x;
    }
    function GetPositionY(){
      return position.y;
    }
    function GetPositionZ(){
      return position.z;
    }
    
    
    self.setPosition  = SetPosition;
    self.setPositionX = SetPositionX;
    self.setPositionY = SetPositionY;
    self.setPositionZ = SetPositionZ;
    
    self.translate  = Translate;
    self.translateX = TranslateX;
    self.translateY = TranslateY;
    self.translateZ = TranslateZ;
    
    self.getPosition  = GetPosition;
    self.getPositionX = GetPositionX;
    self.getPositionY = GetPositionY;
    self.getPositionZ = GetPositionZ;
    
    
    return self;
  }
  
  voxelcss.interfaces.Positioned = Positioned;
  
})();(function(){
  
  
  if(!window.voxelcss) window.voxelcss = {};
  
  
  // implements eventlistener
  // events -> onchange
  function ColorFace(){
    var self = this;
    var undefined;
    
    
    var color = {r:0, g:0, b:0, a:1};
    
    
    self.setColor = SetColor;
    self.getRGBA = GetRGBA;
    self.getHex = GetHex;
    
    self.serialize = Serialize;
    self.clone = Clone;
    
    
    function SetColor(){
      if(arguments.length === 1 && arguments[0].constructor != Number){
        if(arguments[0].constructor == String)
          return SetColorFromHex(arguments[0]);
        else
          return SetColorFromRGBADict(arguments[0]);
      }else{
        return SetColorFromRGBA.apply(this, arguments);
      }
    }
    function GetRGBA(){
      return {
        r: color.r,
        g: color.g,
        b: color.b,
        a: color.a
      };
    }
    function GetHex(){
      return RgbToHex(color.r, color.g, color.b);
    }
    
    function Serialize(){
      return JSON.stringify(color);
    }
    function Clone(){
      return new ColorFace(color);
    }
    
    
    function SetColorFromRGBA(r, g, b, a){
      var old = GetRGBA();
      if(r != undefined && r.constructor == Number) color.r = r;
      if(g != undefined && g.constructor == Number) color.g = g;
      if(b != undefined && b.constructor == Number) color.b = b;
      if(a != undefined && a.constructor == Number) color.a = a;
      TriggerChangeEvent();
      return old;
    }
    function SetColorFromRGBADict(dict){
      if(dict === undefined) return GetRGBA();
      return SetColorFromRGBA(
        dict.r,
        dict.g,
        dict.b,
        dict.a
      );
    }
    function SetColorFromHex(hex){
      if(!hex || hex.constructor !== String) return GetRGBA();
      var old = GetRGBA();
      color = HexToRgb(hex);
      color.a = 1;
      TriggerChangeEvent();
      return old;
    }
    
    function HexToRgb(hex) {
      var shorthandRegex = /^#?([a-f\d])([a-f\d])([a-f\d])$/i;
      hex = hex.replace(shorthandRegex, function(m, r, g, b) {
        return r + r + g + g + b + b;
      });

      var result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
      return result ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16)
      } : null;
    }
    function RgbToHex(r, g, b){
      return ''+((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
    }
    
    function TriggerChangeEvent(){
      self.triggerEvent('change', {target:self});
    }
    
    
    (function Constructor(){
      voxelcss.interfaces.EventListener(self);
      SetColor.apply(this, arguments);
    }).apply(self, arguments);
  }
  
  
  ColorFace.loadFromSerial = function LoadFromSerial(serial){
    var json = JSON.parse(serial);
    return new ColorFace(json);
  }
  
  
  window.voxelcss.ColorFace = ColorFace;
  
  
})();(function(){
  
  if(!window.voxelcss) window.voxelcss = {};
  
  function Editor(){
    var self = this;
    var undefined;
    
    
    var world;
    
    var canAutoSave = false;
    var isEnabled = true;
    
    var tool = {mesh:{}};
    
    
    self.enable = Enable;
    self.disable = Disable;
    self.isEnabled = IsEnabled;
    
    self.enableAutoSave = EnableAutoSave;
    self.disableAutoSave = DisableAutoSave;
    self.canAutoSave = CanAutoSave;
    
    self.save = Save;
    self.load = Load;
    self.isSaved = IsSaved;
    self.deleteSave = DeleteSave;
    
    self.export = Export;
    self.import = Import;
    
    self.add = AddVoxel;
    self.remove = RemoveVoxel;
    
    self.getWorld = GetWorld;
    
    self.setToolMesh = SetToolMesh;
    
    
    function Enable(){
      isEnabled = true;
    }
    function Disable(){
      isEnabled = false;
    }
    function IsEnabled(){
      return isEnabled;
    }
    
    function EnableAutoSave(){
      canAutoSave = true;
    }
    function DisableAutoSave(){
      canAutoSave = false;
    }
    function CanAutoSave(){
      return canAutoSave;
    }
    
    function Save(){
      world.save();
    }
    function Load(){
      var response = world.load();
      LoadWorldVoxels();
      return response;
    }
    function IsSaved(){
      return world.isSaved();
    }
    function DeleteSave(){
      return world.deleteSave();
    }
    
    function Export(){
      return world.export();
    }
    function Import(string){
      var response = world.import(string);
      LoadWorldVoxels();
      return response;
    }
    
    function AddVoxel(voxel){
      BindVoxel(voxel);
      var response = world.add(voxel);
      
      if(canAutoSave) Save();
      return response;
    }
    function RemoveVoxel(voxel){
      var success = world.remove(voxel);
      if(success) UnBindVoxel(voxel);
      
      if(canAutoSave) Save();
      return success;
    }
    
    function GetWorld(){
      return world;
    }
    
    function SetToolMesh(mesh){
      if(mesh === undefined) return tool.mesh;
      
      var old = tool.mesh;
      tool.mesh = mesh;
      return old;
    }
    
    
    function BindVoxel(voxel){
      voxel.addEventListener('VoxelClick', OnVoxelClick);
      
      voxel.addEventListener('TopClick', OnTopClick);
      voxel.addEventListener('BottomClick', OnBottomClick);
      voxel.addEventListener('FrontClick', OnFrontClick);
      voxel.addEventListener('BackClick', OnBackClick);
      voxel.addEventListener('LeftClick', OnLeftClick);
      voxel.addEventListener('RightClick', OnRightClick);
      
      voxel.addEventListener('MeshChange', function(){
        if(canAutoSave) Save();
      });
    }
    function UnBindVoxel(voxel){
      voxel.removeEventListener('VoxelClick', OnVoxelClick);
      
      voxel.removeEventListener('TopClick', OnTopClick);
      voxel.removeEventListener('BottomClick', OnBottomClick);
      voxel.removeEventListener('FrontClick', OnFrontClick);
      voxel.removeEventListener('BackClick', OnBackClick);
      voxel.removeEventListener('LeftClick', OnLeftClick);
      voxel.removeEventListener('RightClick', OnRightClick);
    }
    
    function OnVoxelClick(event){
      if(!isEnabled) return;
      var voxel = event.target;
      RemoveVoxel(voxel);
    }
    function OnTopClick(event){
      if(!isEnabled) return;
      var voxel = event.target;
      DoAddativeShift(voxel, 0, 1, 0);
    }
    function OnBottomClick(event){
      if(!isEnabled) return;
      var voxel = event.target;
      DoAddativeShift(voxel, 0, -1, 0);
    }
    function OnFrontClick(event){
      if(!isEnabled) return;
      var voxel = event.target;
      DoAddativeShift(voxel, 0, 0, 1);
    }
    function OnBackClick(event){
      if(!isEnabled) return;
      var voxel = event.target;
      DoAddativeShift(voxel, 0, 0, -1);
    }
    function OnLeftClick(event){
      if(!isEnabled) return;
      var voxel = event.target;
      DoAddativeShift(voxel, -1, 0, 0);
    }
    function OnRightClick(event){
      if(!isEnabled) return;
      var voxel = event.target;
      DoAddativeShift(voxel, 1, 0, 0);
    }
    function DoAddativeShift(voxel, x, y, z){
      var newVoxel = voxel.clone();
      var dim = newVoxel.getDimension();

      newVoxel.setMesh(tool.mesh);
      newVoxel.translate(x*dim, y*dim, z*dim);

      AddVoxel(newVoxel);
    }
    
    function LoadWorldVoxels(){
      for(var i=0,voxel; voxel=world.getVoxels()[i++];)
        BindVoxel(voxel);
    }
    
    
    (function Constructor(_world, options){
      if(_world === undefined)
        throw 'Editor requires World instance for initialization';
      
      world = _world;
      
      if(options !== undefined && options.autosave === true)
        EnableAutoSave();
      
      LoadWorldVoxels();
    }).apply(self, arguments);
  }
  
  voxelcss.Editor = Editor;
  
})();(function(){
  
  
  if(!window.voxelcss) window.voxelcss = {};
  
  
  var EMPTYGIF = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  
  
  // implements eventlistener
  // events -> onchange
  function ImageFace(){
    var self = this;
    
    
    var source = EMPTYGIF;
    
    
    self.setSource = SetSource;
    self.getSource = GetSource;
    
    self.serialize = Serialize;
    self.clone = Clone;
    
    
    function SetSource(src){
      if(!src) return source;
      var old = source;
      source = src;
      TriggerChangeEvent();
      return old;
    }
    function GetSource(){
      return source;
    }
    
    function Serialize(){
      return source;
    }
    function Clone(){
      return new ImageFace(source);
    }
    
    
    function TriggerChangeEvent(){
      self.triggerEvent('change', {target:self});
    }
    
    
    (function Constructor(src){
      voxelcss.interfaces.EventListener(self);
      SetSource(src);
    }).apply(self, arguments);
  }
  
  
  ImageFace.loadFromSerial = function LoadFromSerial(serial){
    return new ImageFace(serial);
  }
  
  
  window.voxelcss.ImageFace = ImageFace;
  
  
})();(function(){
  
  if(!window.voxelcss) window.voxelcss = {};
  
  // implements interface positioned
  // implements interface eventlistener (positioned dependency)
  // events -> change
  function LightSource(){
    var self = this;
    var undefined;
    
    
    var travelDistance = 500;
    var maxLight = 1;
    var maxDark = 0;
    
    
    self.setTravelDistance = SetTravelDistance;
    self.getTravelDistance = GetTravelDistance;
    
    self.setBrightness = SetBrightness;
    self.getBrightness = GetBrightness;
    
    
    function SetTravelDistance(distance){
      if(distance === undefined || typeof distance != 'number') 
        return travelDistance;
      
      var old = travelDistance;
      travelDistance = distance;
      self.triggerEvent('change', {target:self});
      return old;
    }
    function GetTravelDistance(){
      return travelDistance;
    }
    
    function SetBrightness(dark, light){
      var old = GetBrightness();
      if(typeof light == 'number') maxLight = light;
      if(typeof dark == 'number') maxDark = dark;
      self.triggerEvent('change', {target:self});
      return old;
    }
    function GetBrightness(){
      return [maxDark, maxLight];
    }
    
    
    (function Constructor(x, y, z, distance, dark, light){
      voxelcss.interfaces.Positioned(voxelcss.interfaces.EventListener(self));
      self.setPosition(x, y, z);
      SetTravelDistance(distance);
      SetBrightness(dark, light);
    }).apply(self, arguments);
  }
  
  window.voxelcss.LightSource = LightSource;
  
})();(function(){
  
  if(!window.voxelcss) window.voxelcss = {};
  
  
  var FACETYPES = {
    'image': voxelcss.ImageFace,
    'color': voxelcss.ColorFace
  };
  
  
  // implements event listener
  // events -> onchange
  function Mesh(){
    var self = this;
    
    
    var front;
    var back;
    var left;
    var right;
    var top;
    var bottom;
    
    var canTriggerEvent = true;
    
    
    self.setFront  = SetFront;
    self.setBack   = SetBack;
    self.setLeft   = SetLeft;
    self.setRight  = SetRight;
    self.setTop    = SetTop;
    self.setBottom = SetBottom;
    
    self.getFront  = GetFront;
    self.getBack   = GetBack;
    self.getLeft   = GetLeft;
    self.getRight  = GetRight;
    self.getTop    = GetTop;
    self.getBottom = GetBottom;
    
    self.setFaces  = SetFaces;
    self.getFaces  = GetFaces;
    
    self.serialize = Serialize;
    
    
    function SetFront(face){
      if(face === undefined || !ContainsFaceType(face)) return;
      var old = front;
      if(!!old) old.removeEventListener('change', OnFaceChangeEvent);
      front = face;
      front.addEventListener('change', OnFaceChangeEvent);
      if(canTriggerEvent) TriggerChangeEvent();
      return old;
    }
    function SetBack(face){
      if(face === undefined || !ContainsFaceType(face)) return;
      var old = back;
      if(!!old) old.removeEventListener('change', OnFaceChangeEvent);
      back = face;
      back.addEventListener('change', OnFaceChangeEvent);
      if(canTriggerEvent) TriggerChangeEvent();
      return old;
    }
    function SetLeft(face){
      if(face === undefined || !ContainsFaceType(face)) return;
      var old = left;
      if(!!old) old.removeEventListener('change', OnFaceChangeEvent);
      left = face;
      left.addEventListener('change', OnFaceChangeEvent);
      if(canTriggerEvent) TriggerChangeEvent();
      return old;
    }
    function SetRight(face){
      if(face === undefined || !ContainsFaceType(face)) return;
      var old = right;
      if(!!old) old.removeEventListener('change', OnFaceChangeEvent);
      right = face;
      right.addEventListener('change', OnFaceChangeEvent);
      if(canTriggerEvent) TriggerChangeEvent();
      return old;
    }
    function SetTop(face){
      if(face === undefined || !ContainsFaceType(face)) return;
      var old = top;
      if(!!old) old.removeEventListener('change', OnFaceChangeEvent);
      top = face;
      top.addEventListener('change', OnFaceChangeEvent);
      if(canTriggerEvent) TriggerChangeEvent();
      return old;
    }
    function SetBottom(face){
      if(face === undefined || !ContainsFaceType(face)) return;
      var old = bottom;
      if(!!old) old.removeEventListener('change', OnFaceChangeEvent);
      bottom = face;
      bottom.addEventListener('change', OnFaceChangeEvent);
      if(canTriggerEvent) TriggerChangeEvent();
      return old;
    }
    
    function GetFront(){
      return front;
    }
    function GetBack(){
      return back;
    }
    function GetLeft(){
      return left;
    }
    function GetRight(){
      return right;
    }
    function GetTop(){
      return top;
    }
    function GetBottom(){
      return bottom;
    }
    
    function SetFaces(faces){
      var old = GetFaces();
      
      if(faces === undefined) return old;
      if(ContainsFaceType(faces))
        faces = {
          'front' : faces,
          'back'  : faces,
          'top'   : faces,
          'bottom': faces,
          'left'  : faces,
          'right' : faces
        };
      
      canTriggerEvent = false;
      
      SetFront(faces.front);
      SetBack(faces.back);
      SetLeft(faces.left);
      SetRight(faces.right);
      SetTop(faces.top);
      SetBottom(faces.bottom);
      
      TriggerChangeEvent();
      canTriggerEvent = true;
      
      return old;
    }
    function GetFaces(){
      return {
        'front' : front,
        'back'  : back,
        'left'  : left,
        'right' : right,
        'top'   : top,
        'bottom': bottom
      };
    }
    
    function Serialize(){
      return JSON.stringify({
        'front' : SerializeFace(front),
        'back'  : SerializeFace(back),
        'left'  : SerializeFace(left),
        'right' : SerializeFace(right),
        'top'   : SerializeFace(top),
        'bottom': SerializeFace(bottom)
      });
    }
    
    
    function SerializeFace(face){
      return GetFaceKeyByType(face.constructor) + '(' + face.serialize() + ')';
    }
    function ContainsFaceType(face){
      return !!GetFaceKeyByType(face.constructor);
    }
    function GetFaceKeyByType(type){
      for(var key in FACETYPES){
        var value = FACETYPES[key];
        if (value == type)
          return key;
      }
      return null;
    }
    
    function OnFaceChangeEvent(){
      TriggerChangeEvent();
    }
    function TriggerChangeEvent(){
      self.triggerEvent('change', {target: self, faces:GetFaces()});
    }
    
    
    (function Constructor(faces){
      voxelcss.interfaces.EventListener(self);
      SetFaces(new voxelcss.ImageFace());
      SetFaces(faces);
    }).apply(self, arguments);
  }
  
  Mesh.loadFromSerial = function LoadFromSerial(serial){
    var json = JSON.parse(serial);
    return new Mesh({
        'front' : LoadFaceFromSerial(json.front),
        'back'  : LoadFaceFromSerial(json.back),
        'left'  : LoadFaceFromSerial(json.left),
        'right' : LoadFaceFromSerial(json.right),
        'top'   : LoadFaceFromSerial(json.top),
        'bottom': LoadFaceFromSerial(json.bottom)
    });
  }
  function LoadFaceFromSerial(compositeSerial){
    var index = compositeSerial.indexOf('(');
    var type = compositeSerial.slice(0, index);
    var typeSerial = compositeSerial.slice(index+1, -1);
    return FACETYPES[type].loadFromSerial(typeSerial);
  }
  
  window.voxelcss.Mesh = Mesh;
  
})();(function(){
  
  if(!window.voxelcss) window.voxelcss = {};
  
  // EVENTS
  //    onorbit
  //    onpan
  //    onzoom
  function Scene(){
    var self = this;
    var undefined;
    
    
    var parentContainer;
    var sceneElement;
    var zoomElement;
    var cameraElement;
    var isAttached = false;
    
    var rotation = {x:0, y:0, z:0};
    var pan = {x:0, y:0, z:0};
    var zoom = 1;
    
    var mouse = {
      start: {x:0, y:0},
      current: {x:0, y:0},
      lastMove: {x:0, y:0},
      shiftDown: false
    }
    
    var canOrbit = true;
    var canPan = true;
    var canZoom = true;
    
    var lightSources = [];
    var voxels = [];
    
    
    self.rotate = Rotate;
    self.rotateX = RotateX;
    self.rotateY = RotateY;
    self.rotateZ = RotateZ;
    
    self.setRotation  = SetRotation;
    self.setRotationX = SetRotationX;
    self.setRotationY = SetRotationY;
    self.setRotationZ = SetRotationZ;
    
    self.getRotation  = GetRotation;
    self.getRotationX = GetRotationX;
    self.getRotationY = GetRotationY;
    self.getRotationZ = GetRotationZ;
    
    self.pan  = Pan;
    self.panX = PanX;
    self.panY = PanY;
    self.panZ = PanZ;
    
    self.setPan  = SetPan;
    self.setPanX = SetPanX;
    self.setPanY = SetPanY;
    self.setPanZ = SetPanZ;
    
    self.getPan  = GetPan;
    self.getPanX = GetPanX;
    self.getPanY = GetPanY;
    self.getPanZ = GetPanZ;
    
    self.zoom = Zoom;
    self.setZoom = SetZoom;
    self.getZoom = GetZoom;
    
    self.attach = Attach;
    self.detach = Detach;
    self.isAttached = IsAttached;
    self.getParentElement = GetParementElement;
    
    self.enableOrbit = EnableOrbit;
    self.disableOrbit = DisableOrbit;
    self.canOrbit = CanOrbit;

    self.enablePan = EnablePan;
    self.disablePan = DisablePan;
    self.canPan = CanPan;
    
    self.enableZoom = EnableZoom;
    self.disableZoom = DisableZoom;
    self.canZoom = CanZoom;
    
    self.add = AddVoxel;
    self.remove = RemoveVoxel;
    self.getVoxels = GetVoxels;
    
    self.addLightSource = AddLightSource;
    self.removeLightSource = RemoveLightSource;
    self.getLightSources = GetLightSources;
    
    
    function Rotate(x, y, z){
      return {
        x: RotateX(x),
        y: RotateY(y),
        z: RotateZ(z)
      }
    }
    function RotateX(x){
      if(x === undefined || typeof x != 'number')
        return rotation.x;
      
      var old = rotation.x;
      rotation.x += x;
      UpdateSceneTransforms();
      return old;
    }
    function RotateY(y){
      if(y === undefined || typeof y != 'number')
        return rotation.y;
      
      var old = rotation.y;
      rotation.y += y;
      UpdateSceneTransforms();
      return old;
    }
    function RotateZ(z){
      if(z === undefined || typeof z != 'number')
        return rotation.z;
      
      var old = rotation.z;
      rotation.z += z;
      UpdateSceneTransforms();
      return old;
    }
    
    function SetRotation(x, y, z){
      var old = {
        x: SetRotationX(x),
        y: SetRotationY(y),
        z: SetRotationZ(z)
      };
      
      UpdateSceneTransforms();
      return old;
    }
    function SetRotationX(x){
      if(x === undefined || typeof x != 'number')
        return rotation.x;
      
      var old = rotation.x;
      rotation.x = x;
      UpdateSceneTransforms();
      return old;
    }
    function SetRotationY(y){
      if(y === undefined || typeof y != 'number')
        return rotation.y;
      
      var old = rotation.y;
      rotation.y = y;
      UpdateSceneTransforms();
      return old;
    }
    function SetRotationZ(z){
      if(z === undefined || typeof z != 'number')
        return rotation.z;
      
      var old = rotation.z;
      rotation.z = z;
      UpdateSceneTransforms();
      return old;
    }
    
    function GetRotation(){
      return {
        x: rotation.x,
        y: rotation.y,
        z: rotation.z
      };
    }
    function GetRotationX(){
      return rotation.x;
    }
    function GetRotationY(){
      return rotation.y;
    }
    function GetRotationZ(){
      return rotation.z;
    }
    
    function Pan(x, y, z){
      return {
        x: PanX(x),
        y: PanY(y),
        z: PanZ(z)
      }
    }
    function PanX(x){
      if(x === undefined || typeof x != 'number')
        return pan.x;
      
      var old = pan.x;
      pan.x += x;
      UpdateSceneTransforms();
      return old;
    }
    function PanY(y){
      if(y === undefined || typeof y != 'number')
        return pan.y;
      
      var old = pan.y;
      pan.y += y;
      UpdateSceneTransforms();
      return old;
    }
    function PanZ(z){
      if(z === undefined || typeof z != 'number')
        return pan.z;
      
      var old = pan.z;
      pan.z += z;
      UpdateSceneTransforms();
      return old;
    }
    
    function SetPan(x, y, z){
      var old = {
        x: SetPanX(x),
        y: SetPanY(y),
        z: SetPanZ(z)
      };
      
      UpdateSceneTransforms();
      return old;
    }
    function SetPanX(x){
      if(x === undefined || typeof x != 'number')
        return pan.x;
      
      var old = pan.x;
      pan.x = x;
      UpdateSceneTransforms();
      return old;
    }
    function SetPanY(y){
      if(y === undefined || typeof y != 'number')
        return pan.y;
      
      var old = pan.y;
      pan.y = y;
      UpdateSceneTransforms();
      return old;
    }
    function SetPanZ(z){
      if(z === undefined || typeof z != 'number')
        return pan.z;
      
      var old = pan.z;
      pan.z = z;
      UpdateSceneTransforms();
      return old;
    }
    
    function GetPan(){
      return {
        x: pan.x,
        y: pan.y,
        z: pan.z
      };
    }
    function GetPanX(){
      return pan.x;
    }
    function GetPanY(){
      return pan.y;
    }
    function GetPanZ(){
      return pan.z;
    }
    
    function Zoom(_zoom){
      if(_zoom === undefined || typeof _zoom != 'number')
        return zoom;
      
      var old = zoom;
      zoom += _zoom;
      UpdateSceneTransforms();
      return old;
    }
    function SetZoom(_zoom){
      if(_zoom === undefined || typeof _zoom != 'number')
        return zoom;
      
      var old = zoom;
      zoom = _zoom;
      UpdateSceneTransforms();
      return zoom;
    }
    function GetZoom(){
      return zoom;
    }
    
    function Attach(elem){
      if(isAttached) throw 'Cannot attach currently attached scene';
      
      parentContainer = elem;
      elem.appendChild(sceneElement);
      isAttached = true;
    }
    function Detach(){
      if(!isAttached) throw 'Cannot detach currently detached scene';;
      isAttached = false;
      sceneElement.parentElement.removeChild(sceneElement);
    }
    function IsAttached(){
      return isAttached;
    }
    function GetParementElement(){
      return parentContainer;
    }
    
    function EnableOrbit(){
      if(canOrbit) return;
      canOrbit = true;
    }
    function DisableOrbit(){
      if(!canOrbit) return;
      canOrbit = false;
    }
    function CanOrbit(){
      return canOrbit;
    }
    
    function EnablePan(){
      if(canPan) return;
      canPan = true;
    }
    function DisablePan(){
      if(!canPan) return;
      canPan = false;
    }
    function CanPan(){
      return canPan;
    }
    
    function EnableZoom(){
      if(canZoom) return;
      canZoom = true;
    }
    function DisableZoom(){
      if(!canZoom) return;
      canZoom = false;
    }
    function CanZoom(){
      return canZoom;
    }
    
    function AddVoxel(voxel){
      cameraElement.appendChild(voxel.getDomElement());
      voxels.push(voxel);
      voxel.setParentScene(self);
      if(lightSources.length !== 0) voxel.updateLightSource(lightSources);
    }
    function RemoveVoxel(voxel){
      cameraElement.removeChild(voxel.getDomElement());
      voxels.splice(voxels.indexOf(voxel), 1);
      voxel.removeParentScene();
    }
    function GetVoxels(){
      return voxels.concat([]);
    }
    
    function AddLightSource(source){
      var index = lightSources.indexOf(source);
      if(index !== -1) return false;
      
      source.addEventListener('change', UpdateVoxelLighting);
      source.addEventListener('move', UpdateVoxelLighting);
      
      lightSources.push(source);
      UpdateVoxelLighting();
      
      return true;
    }
    function RemoveLightSource(source){
      var index = lightSources.indexOf(source);
      if(index === -1) return false;
      
      source.removeEventListener('change', UpdateVoxelLighting);
      source.removeEventListener('move', UpdateVoxelLighting);
      
      lightSources.splice(index, 1);
      UpdateVoxelLighting();
      
      return true;
    }
    function GetLightSources(){
      return lightSources;
    }
    
    
    function CreateSceneElement(){
      sceneElement = document.createElement('div');
      sceneElement.setAttribute('class', 'scene');
      
      zoomElement = document.createElement('div');
      zoomElement.setAttribute('class', 'zoom');
      
      cameraElement = document.createElement('div');
      cameraElement.setAttribute('class', 'camera');
      
      sceneElement.appendChild(zoomElement);
      zoomElement.appendChild(cameraElement);
    }
    
    function BindMouse(){
      sceneElement.addEventListener('mousedown', MouseDown);
      sceneElement.addEventListener('mousewheel', OnScroll);
      sceneElement.addEventListener('wheel', OnScroll);
    }
    function MouseDown(event){
      mouse.start.x = event.x || event.clientX;
      mouse.start.y = event.y || event.clientY;
    
      mouse.current.x = event.x || event.clientX;
      mouse.current.y = event.y || event.clientY;
    
      window.addEventListener('mousemove', MouseMove);
      window.addEventListener('mouseup', MouseUp);
    }
    function MouseUp(event){
      window.removeEventListener('mousemove', MouseMove);
      window.removeEventListener('mouseup', MouseUp);
    }
    function MouseMove(event){
      mouse.lastMove.dx = (event.x || event.clientX) - mouse.current.x;
      mouse.lastMove.dy = (event.y || event.clientY) - mouse.current.y;
    
      mouse.current.x = event.x || event.clientX;
      mouse.current.y = event.y || event.clientY;
      
      if (canPan && mouse.shiftDown){
        Pan(mouse.lastMove.dx, mouse.lastMove.dy);
        UpdateSceneTransforms();
        
        self.triggerEvent('pan', {
          rotation: GetRotation(),
          pan: GetPan(),
          zoom: GetZoom(),
          target: self
        });
      }else if(canOrbit){
        var rotations = 2;
        rotation.y += mouse.lastMove.dx / window.innerWidth * Math.PI*2 * rotations;
        rotation.x -= mouse.lastMove.dy / window.innerHeight * Math.PI*2 * rotations;
        UpdateSceneTransforms();
        
        self.triggerEvent('orbit', {
          rotation: GetRotation(),
          pan: GetPan(),
          zoom: GetZoom(),
          target: self
        });
      }
    }
    function OnScroll(event){
      if(!canZoom) return;
      
      zoom += event.deltaY / 5000;
      UpdateSceneTransforms();
      event.preventDefault();
      
      self.triggerEvent('zoom', {
        rotation: GetRotation(),
        pan: GetPan(),
        zoom: GetZoom(),
        target: self
      });
      return false;
    }
    
    function BindKeyboard(){
      window.addEventListener('keydown', KeyDown);
      window.addEventListener('keyup', KeyUp);
    }
    function KeyDown(event){
      if(event.keyCode === 16 || event.which === 16)
        mouse.shiftDown = true;
    }
    function KeyUp(event){
      if(event.keyCode === 16 || event.which === 16)
        mouse.shiftDown = false;
    }
    
    function UpdateSceneTransforms(){
      cameraElement.style.transform = 'rotateX('+rotation.x+'rad) rotateY('+rotation.y+'rad) rotateZ('+rotation.z+'rad)';
      zoomElement.style.transform  = 'scale('+zoom+', '+zoom+')';
      zoomElement.style.transform += ' translateX('+pan.x+'px) translateY('+pan.y+'px) translateZ('+pan.z+'px)';
      
      UpdateVoxelLighting();
    }
    function UpdateVoxelLighting(){
      if(lightSources.length === 0) return;
      for(var i=0,voxel; voxel=voxels[i++];)
        voxel.updateLightSource(lightSources);
    }
    
    
    (function Constructor(){
      voxelcss.interfaces.EventListener(self);
      
      CreateSceneElement();
      BindMouse();
      BindKeyboard();
    }).apply(self, arguments);
  }
  
  voxelcss.Scene = Scene;
  
})();(function(){
  
  if(!window.voxelcss) window.voxelcss = {};
  
  // EVENTS
  //    onCubeClick
  //    onTopClick
  //    onBottomClick
  //    onFrontClick
  //    onBackClick
  //    onLeftClick
  //    onRightClick
  //    onMeshChange
  function Voxel(){
    var self = this;
    var undefined;
    
    
    var cubeElement;
    var animElement;
    var faces = {};
    var mesh;
    
    var dimension = 0;
    
    var parentScene;
    
    
    self.setMesh = SetMesh;
    self.getMesh = GetMesh;
    
    self.animUp = AnimUp;
    self.animDown = AnimDown;
    self.addToScene = AddToScene;
    self.removeFromScene = RemoveFromScene;
    self.setParentScene = SetParentScene;
    self.removeParentScene = RemoveParentScene;
    
    self.setDimension = SetDimension;
    self.getDimension = GetDimension;
    
    self.getDomElement = GetDomElement;
    
    self.clone = Clone;
    
    self.updateLightSource = UpdateLightSource;
    
    
    function SetMesh(_mesh){
      if(_mesh === undefined || _mesh.constructor !== voxelcss.Mesh) return;
      var old = mesh;
      if(!!old) old.removeEventListener('change', OnMeshChange);
      mesh = _mesh;
      mesh.addEventListener('change', OnMeshChange);
      ApplyMesh();
      return old;
    }
    function GetMesh(){
      return mesh;
    }
    
    function AnimUp(scene){
      if(scene === undefined)
        throw 'Scene required to add voxel to scene';
      
      parentScene = scene;
      animElement.setAttribute('class', 'anim up');
      AppendToScene();
    }
    function AnimDown(scene){
      if(scene === undefined)
        throw 'Scene required to add voxel to scene';
      
      parentScene = scene;
      animElement.setAttribute('class', 'anim down');
      AppendToScene();
    }
    function AddToScene(scene){
      if(scene === undefined)
        throw 'Scene required to add voxel to scene';
      
      parentScene = scene;
      animElement.setAttribute('class', 'anim');
      AppendToScene();
    }
    function RemoveFromScene(){
      if(parentScene === undefined) return;
      parentScene.remove(self);
    }
    function SetParentScene(scene){
      parentScene = scene;
    }
    function RemoveParentScene(){
      parentScene = undefined;
    }
    
    function SetDimension(dim){
      if(dim === undefined || typeof dim != 'number') 
        return dimension;
      
      var old = dimension;
      dimension = dim;
      return old;
    }
    function GetDimension(){
      return dimension;
    }
    
    function GetDomElement(){
      return cubeElement;
    }
    
    function Clone(){
      return new voxelcss.Voxel(
        self.getPositionX(),
        self.getPositionY(),
        self.getPositionZ(),
        dimension,
        { mesh: mesh }
      );
    }
    
    function UpdateLightSource(lightSources){
      var front  = 1;
      var back   = 1;
      var left   = 1;
      var right  = 1;
      var top    = 1;
      var bottom = 1;
      
      for(var i=0,lightSource; lightSource=lightSources[i++];){
        var brightness = lightSource.getBrightness();
        var scale = brightness[1] - brightness[0];
        var shift = 1 - brightness[1];
      
        var x = lightSource.getPositionX();
        var y = lightSource.getPositionY();
        var z = lightSource.getPositionZ();

        if(back > 0){
          var result = AngleFromLightSource(x, y, z, {A:0, B:0, C:-1});
          var angle = result.angle;
          var percent = 1 - angle / (Math.PI/2);
          percent = ApplyLightingCurve(percent);
          percent = Math.min(1, percent + Math.pow(result.distance / lightSource.getTravelDistance(), 6));
          var opacity = (result.direction < 0 ? 1 : percent) * scale + shift;
          back = Math.max(0, back - (1 - opacity));
        }
      
        if(front > 0){
          var result = AngleFromLightSource(x, y, z, {A:0, B:0, C:1});
          var angle = result.angle;
          var percent = 1 - angle / (Math.PI/2);
          percent = ApplyLightingCurve(percent);
          percent = Math.min(1, percent + Math.pow(result.distance / lightSource.getTravelDistance(), 6));
          var opacity = (result.direction < 0 ? 1 : percent) * scale + shift;
          front = Math.max(0, front - (1 - opacity));
        }
      
        if(left > 0){
          var result = AngleFromLightSource(x, y, z, {A:-1, B:0, C:0});
          var angle = result.angle;
          var percent = 1 - angle / (Math.PI/2);
          percent = ApplyLightingCurve(percent);
          percent = Math.min(1, percent + Math.pow(result.distance / lightSource.getTravelDistance(), 6));
          var opacity = (result.direction < 0 ? 1 : percent) * scale + shift;
          left = Math.max(0, left - (1 - opacity));
        }
      
        if(right > 0){
          var result = AngleFromLightSource(x, y, z, {A:1, B:0, C:0});
          var angle = result.angle;
          var percent = 1 - angle / (Math.PI/2);
          percent = ApplyLightingCurve(percent);
          percent = Math.min(1, percent + Math.pow(result.distance / lightSource.getTravelDistance(), 6));
          var opacity = (result.direction < 0 ? 1 : percent) * scale + shift;
          right = Math.max(0, right - (1 - opacity));
        }
      
        if(top > 0){
          var result = AngleFromLightSource(x, y, z, {A:0, B:1, C:0});
          var angle = result.angle;
          var percent = 1 - angle / (Math.PI/2);
          percent = ApplyLightingCurve(percent);
          percent = Math.min(1, percent + Math.pow(result.distance / lightSource.getTravelDistance(), 6));
          var opacity = (result.direction < 0 ? 1 : percent) * scale + shift;
          top = Math.max(0, top - (1 - opacity));
        }
      
        if(bottom > 0){
          var result = AngleFromLightSource(x, y, z, {A:0, B:-1, C:0});
          var angle = result.angle;
          var percent = 1 - angle / (Math.PI/2);
          percent = ApplyLightingCurve(percent);
          percent = Math.min(1, percent + Math.pow(result.distance / lightSource.getTravelDistance(), 6));
          var opacity = (result.direction < 0 ? 1 : percent) * scale + shift;
          bottom = Math.max(0, bottom - (1 - opacity));
        }
      }
      
      faces['front'].shader.style.opacity  = front;
      faces['back'].shader.style.opacity   = back;
      faces['left'].shader.style.opacity   = left;
      faces['right'].shader.style.opacity  = right;
      faces['top'].shader.style.opacity    = top;
      faces['bottom'].shader.style.opacity = bottom;
    }
    // changes how light something is while in the light
    // and how dark something is while in the dark
    // AKA how much light means full brightness
    function ApplyLightingCurve(percent){
      return Math.pow(percent, 3);
    }
    function AngleFromLightSource(x, y, z, plane){
      var rotMatrix = GenRotMatrix(parentScene.getRotationX(), -parentScene.getRotationY(), parentScene.getRotationZ());
      var point = {x:x, y:y, z:z};
      var rotatedPoint = Rotate(point, rotMatrix);
      rotatedPoint = {
         x: rotatedPoint.x - self.getPositionX() - plane.A * self.getDimension()/2,
         y: rotatedPoint.y - self.getPositionY() - plane.B * self.getDimension()/2,
         z: rotatedPoint.z - self.getPositionZ() - plane.C * self.getDimension()/2
      }
      var distance = Math.sqrt(Math.pow(rotatedPoint.x, 2) + Math.pow(rotatedPoint.y, 2) + Math.pow(rotatedPoint.z, 2));
      var direction = Math.abs(plane.C) == 1 ? plane.C * rotatedPoint.z : (Math.abs(plane.B) == 1 ? plane.B * rotatedPoint.y : plane.A * rotatedPoint.x);
      var angle = Math.asin(Math.abs(rotatedPoint.x * plane.A + rotatedPoint.y * plane.B + rotatedPoint.z * plane.C) / (Math.sqrt(Math.pow(rotatedPoint.x, 2) + Math.pow(rotatedPoint.y, 2) + Math.pow(rotatedPoint.z, 2))));
      return {angle:angle, direction:direction, distance:distance};
    }
    function GenRotMatrix(rotX, rotY, rotZ){
      var rot_x = [
        [1, 0             , 0              ],
        [0, Math.cos(rotX), -Math.sin(rotX)],
        [0, Math.sin(rotX),  Math.cos(rotX)]
      ],
      rot_y = [
        [ Math.cos(rotY), 0, Math.sin(rotY)],
        [0              , 1, 0             ],
        [-Math.sin(rotY), 0, Math.cos(rotY)]
      ],
      rot_z = [
        [Math.cos(rotZ), -Math.sin(rotZ), 0],
        [Math.sin(rotZ),  Math.cos(rotZ), 0],
        [0             ,  0             , 1]
      ]
      return MultiplyMatrices(MultiplyMatrices(rot_z, rot_y), rot_x);
    }
    function Rotate(point, rotMatrix){
      var column_vector = [[point.x], [point.y], [point.z]],
      rotated = MultiplyMatrices(rotMatrix, column_vector);
		
      return {
        x: rotated[0][0],
        y: rotated[1][0],
        z: rotated[2][0]
      }
    }
    function MultiplyMatrices(a, b) {
      var aNumRows = a.length, aNumCols = a[0].length,
      bNumRows = b.length, bNumCols = b[0].length,
      m = new Array(aNumRows);  // initialize array of rows
      for (var r = 0; r < aNumRows; ++r) {
        m[r] = new Array(bNumCols); // initialize the current row
        for (var c = 0; c < bNumCols; ++c) {
          m[r][c] = 0;             // initialize the current cell
          for (var i = 0; i < aNumCols; ++i) {
            m[r][c] += a[r][i] * b[i][c];
          }
        }
      }
      return m;
    }
    
    
    function OnMeshChange(){
      ApplyMesh();
      self.triggerEvent('MeshChange', {target:self, mesh:mesh});
    }
    function ApplyMesh(){
      var _mesh = mesh.getFaces();
      for(var label in faces){
        var faceMesh = _mesh[label];
        if (faceMesh instanceof voxelcss.ImageFace){
          faces[label].src = faceMesh.getSource();
          faces[label].removeAttribute('class');
        }else if(faceMesh instanceof voxelcss.ColorFace){
          var faceElem = faces[label].parentElement;
          faceElem.style.background = '#' + faceMesh.getHex();
          faces[label].setAttribute('class', 'colored');
        }
      }
    }
  
    function CreateCube(){
      cubeElement = CreateElem('div', 'cube');
      animElement = CreateElem('div', 'anim');
    
      CreateFace('top');
      CreateFace('bottom');
      CreateFace('front');
      CreateFace('back');
      CreateFace('left');
      CreateFace('right');
    
      cubeElement.appendChild(animElement);
    }
    function CreateFace(label){
      var wrapper = CreateElem('div', 'face '+label);
      wrapper.style.width = dimension + 'px';
      wrapper.style.height = dimension + 'px';
      wrapper.style.marginLeft = -dimension/2 + 'px';
      wrapper.style.marginTop = -dimension/2 + 'px';
      
      switch(label){
        case 'top'   :
          wrapper.style.transform = 'rotateX(90deg) translateZ('+dimension/2+'px)';
          wrapper.addEventListener('click', OnTopClicked);
        break;
        case 'bottom':
          wrapper.style.transform = 'rotateX(90deg) translateZ(-'+dimension/2+'px)';
          wrapper.addEventListener('click', OnBottomClicked);
        break;
        case 'left'  :
          wrapper.style.transform = 'rotateY(90deg) translateZ(-'+dimension/2+'px)';
          wrapper.addEventListener('click', OnLeftClicked);
        break;
        case 'right' :
          wrapper.style.transform = 'rotateY(90deg) translateZ('+dimension/2+'px)';
          wrapper.addEventListener('click', OnRightClicked);
        break;
        case 'front' :
          wrapper.style.transform = 'translateZ('+dimension/2+'px)';
          wrapper.addEventListener('click', OnFrontClicked);
        break;
        case 'back'  :
          wrapper.style.transform = 'translateZ(-'+dimension/2+'px)';
          wrapper.addEventListener('click', OnBackClicked);
        break;
      }
      wrapper.addEventListener('contextmenu', OnVoxelClick);
      
      var image = CreateElem('img', '');
      faces[label] = image;
      
      var shader = CreateElem('div', 'shader');
      faces[label].shader = shader;
      
      wrapper.appendChild(image);
      wrapper.appendChild(shader);
      animElement.appendChild(wrapper);
    }
    function CreateElem(type, cls){
      var elem = document.createElement(type);
      elem.setAttribute('class', cls);
      return elem;
    }
    
    function UpdatePosition(){
      var position = self.getPosition();
      cubeElement.style.transform = 'translate3d('+position.x+'px, '+-position.y+'px, '+position.z+'px)';
    }
    function AppendToScene(){
      parentScene.add(self);
    }
    
    function OnVoxelClick(event){
      event.preventDefault();
      
      self.triggerEvent('VoxelClick', {
        target: self
      });
      
      return false;
    }
    function OnTopClicked(){
      self.triggerEvent('TopClick', {
        target: self
      });
    }
    function OnBottomClicked(){
      self.triggerEvent('BottomClick', {
        target: self
      });
    }
    function OnLeftClicked(){
      self.triggerEvent('LeftClick', {
        target: self
      });
    }
    function OnRightClicked(){
      self.triggerEvent('RightClick', {
        target: self
      });
    }
    function OnFrontClicked(){
      self.triggerEvent('FrontClick', {
        target: self
      });
    }
    function OnBackClicked(){
      self.triggerEvent('BackClick', {
        target: self
      });
    }
  
  
    (function Constructor(x, y, z, dim, options){
      voxelcss.interfaces.Positioned(voxelcss.interfaces.EventListener(self));
      self.addEventListener('move', UpdatePosition);
      
      SetDimension(dim);
      CreateCube();
      
      self.setPosition(x, y, z);
    
      SetMesh(new voxelcss.Mesh());
      if(options !== undefined && options.mesh !== undefined)
        SetMesh(options.mesh);
    }).apply(self, arguments);
  }
  
  voxelcss.Voxel = Voxel;
  
})();(function(){
  
  if(!window.voxelcss) window.voxelcss = {};
  
  function World(){
    var self = this;
    var undefined;
    
    
    var scene;
    var worldLabel = '*';
    var voxels = [];
    
    
    self.add = AddVoxel;
    self.remove = RemoveVoxel;
    
    self.export = Export;
    self.import = Import;
    
    self.save = SaveToBrowser;
    self.load = LoadFromBrowser;
    self.isSaved = IsSavedToBrowser;
    self.deleteSave = DeleteSave;
    
    self.getScene = GetScene;
    self.getVoxels = GetVoxels;
    
    
    function AddVoxel(voxel){
      voxels.push(voxel);
      return scene.add(voxel);
    }
    function RemoveVoxel(voxel){
      var index = voxels.indexOf(voxel);
      if(index == -1) return false;
      
      scene.remove(voxel);
      voxels.splice(index, 1);
      
      return true;
    }
    
    function Export(){
      var json = [];
      
      for(var i=0,voxel; voxel=voxels[i++];)
        json.push({
          position: voxel.getPosition(),
          dimension: voxel.getDimension(),
          mesh: voxel.getMesh().serialize()
        });
      
        return JSON.stringify(json);
    }
    function Import(string){
      ClearBlocks();
      
      var json = JSON.parse(string+'');
      
      for(var i=0,serial; serial=json[i++];){
        var voxel = new voxelcss.Voxel(serial.position.x, serial.position.y, serial.position.z, serial.dimension);
        voxel.setMesh(voxelcss.Mesh.loadFromSerial(serial.mesh));
        AddVoxel(voxel);
      }
    }
    
    function SaveToBrowser(){
      localStorage.setItem(FormSaveName(), Export());
    }
    function LoadFromBrowser(){
      Import(localStorage.getItem(FormSaveName()) || '[]');
    }
    function IsSavedToBrowser(){
      return !!localStorage.getItem(FormSaveName());
    }
    function DeleteSave(){
      localStorage.setItem(FormSaveName(), '');
    }
    
    function GetScene(){
      return scene;
    }
    function GetVoxels(){
      return voxels.concat([]);
    }
    
    
    function ClearBlocks(){
      while(voxels.length > 0)
        RemoveVoxel(voxels[0]);
    }
    function FormSaveName(){
      return 'savedWorld<'+worldLabel+'>';
    }
    
    
    (function Constructor(_scene, _worldLabel){
      if(_scene === undefined)
        throw 'World cannot be instantiated without a Scene instance';
      
      scene = _scene;
      
      if(_worldLabel !== undefined)
        worldLabel = _worldLabel;
    }).apply(self, arguments);
  }
  
  voxelcss.World = World;
  
})();