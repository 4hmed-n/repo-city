import { Vector3, Mesh, CapsuleGeometry, MeshStandardMaterial } from 'three';

export class Character {
  position: Vector3;
  facing: number; // yaw rotation in radians
  velocity: Vector3;
  moveSpeed: number = 5; // 5 units/sec
  sprintMultiplier: number = 2; // 2x
  height: number = 1.7; // 1.7 units
  
  private mesh: Mesh | null = null;

  constructor(initialPosition: Vector3) {
    this.position = initialPosition.clone();
    this.position.y = 0; // Always at ground level
    this.facing = 0;
    this.velocity = new Vector3();
    
    // Create character mesh (capsule: 1.7 units tall, 0.5 diameter)
    const geometry = new CapsuleGeometry(0.25, 1.2, 4, 8);
    const material = new MeshStandardMaterial({ color: 0x4CAF50 });
    this.mesh = new Mesh(geometry, material);
    this.mesh.position.copy(this.position);
    this.mesh.position.y = this.height / 2; // Center at mid-height
  }

  setMovement(forward: number, right: number, sprint: boolean): void {
    // Calculate velocity based on facing direction and input
    const speed = sprint ? this.moveSpeed * this.sprintMultiplier : this.moveSpeed;
    
    // Forward/backward movement in facing direction
    const forwardX = Math.sin(this.facing) * forward;
    const forwardZ = Math.cos(this.facing) * forward;
    
    // Strafe left/right (90° from facing)
    const rightX = Math.cos(this.facing) * right;
    const rightZ = -Math.sin(this.facing) * right;
    
    this.velocity.x = (forwardX + rightX) * speed;
    this.velocity.z = (forwardZ + rightZ) * speed;
    this.velocity.y = 0; // No vertical movement
  }

  update(deltaTime: number): void {
    // Update position based on velocity
    this.position.x += this.velocity.x * deltaTime;
    this.position.z += this.velocity.z * deltaTime;
    this.position.y = 0; // Constrain to ground level
    
    // Update mesh position
    if (this.mesh) {
      this.mesh.position.copy(this.position);
      this.mesh.position.y = this.height / 2;
      
      // Rotate mesh to face movement direction when moving
      if (this.velocity.length() > 0.01) {
        this.mesh.rotation.y = Math.atan2(this.velocity.x, this.velocity.z);
      }
    }
  }

  getMesh(): Mesh | null {
    return this.mesh;
  }

  dispose(): void {
    if (this.mesh) {
      this.mesh.geometry.dispose();
      (this.mesh.material as MeshStandardMaterial).dispose();
      this.mesh = null;
    }
  }
}
