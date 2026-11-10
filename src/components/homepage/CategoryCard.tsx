import React from 'react';
import Tshirt from '../../assets/T-shirt.svg';
import dress from '../../assets/Dress.svg';
import watch from '../../assets/Watch.svg';
import fork from '../../assets/Fork and knife with plate.svg';
import soccer from '../../assets/Soccer ball.svg';
import books from '../../assets/Books.svg';
import home from '../../assets/Shallow pan of food.svg';
import health from '../../assets/Stethoscope.svg';
import mobile from '../../assets/Mobile phone.svg';
import laptop from '../../assets/Laptop.svg';
import desktop from '../../assets/Desktop computer.svg';
import headphone from '../../assets/Headphone.svg';
import jewery from '../../assets/Ring.svg';
import plus from '../../assets/2795_PlusSign_1024px_01_02 1.svg';
import { Link } from 'react-router-dom';
import { slugify } from '../../data/mock';
import { shelfGrid, shelfTile } from './gridClasses';

interface Category {
  id: number;
  name: string;
  image: string;
  color: string;
  style:{
    backgroundColor: string;
  }

}

const CategoryCard: React.FC = () => {
  const categories: Category[] = [
    {
      id: 1,
      name: 'Men Clothes',
      image: Tshirt,
      color: 'white',
      style: {
        backgroundColor: 'white',
      }
    },
    {
      id: 2,
      name: 'Women Clothes',
      image: dress,
      color: 'white',
      style: {
        backgroundColor: 'white',
      }
    },
    {
      id: 3,
      name: 'Watches',
      image: watch,
      color: 'white',
      style: {
        backgroundColor: 'white',
      }
    },
    {
      id: 4,
      name: 'Home Appliances',
      image: fork,
      color: 'white',
      style: {
        backgroundColor: 'white',
      }

    },
    {
      id: 5,
      name: 'Sports',
      image: soccer,
      color: 'white',
      style: {
        backgroundColor: 'white',
      }
    },
    {
      id: 6,
      name: 'Books',
      image: books,
      color: 'white',
      style: {
        backgroundColor: 'white',
      }
    },
    {
      id: 7,
      name: 'Home & Living',
      image: home,
      color: 'white',
      style: {
        backgroundColor: 'white',
      }
    },
    {
      id: 8,
      name: 'Health ',
      image: health,
      color: 'white',
      style: {
        backgroundColor: 'white',
      }
    },
    {
      id: 9,
      name: 'Mobile',
      image: mobile,
        color: 'white',
      style: {
        backgroundColor: 'white',
      }
    },
    {
      id: 10,
      name: 'Laptop',
      image: laptop,
      color: 'white',
      style: {
        backgroundColor: 'white',
      }
    },
    {
      id: 11,
      name: 'Desktop',
      image: desktop,
        color: 'white',
      style: {
        backgroundColor: 'white',
      }
    },
    {
      id: 12,
      name: 'Headphone',
      image: headphone,
      color: 'white',
      style: {
        backgroundColor: 'white',
      }
    },
    {
      id: 13,
      name: 'Jewelry',
      image: jewery,
      color: 'white',
      style: {
        backgroundColor: 'white',
      }
    },
    {
      id: 14,
      name: 'All Categories',
      image: plus,
      color: 'white',
      style: {
        backgroundColor: 'rgba(234, 234, 234, 1)'
      },

    },
  ];

  return (
<>

  <div className={shelfGrid}>
  
  {categories.map((category) => (
   <Link key={category.id} to={category.name === 'All Categories' ? '/categories' : `/category/${slugify(category.name)}`}>
  <div
      className={`min-h-[48px] ${shelfTile}`}>
    <div
        key={category.id}
        style={{
          backgroundColor: category.style.backgroundColor,

        }}
        className="myComponent h-[128px] max-h-[128px] flex flex-col justify-center items-center gap-2 rounded-xl px-2">
      <div className="flex justify-start items-start flex-grow-0 flex-shrink-0 relative gap-2">
        <img
          src={category.image}
          alt="Tshirt"
          className="flex-grow-0 flex-shrink-0"
        />
      </div>
      <div className="flex justify-center items-start flex-grow-0 flex-shrink-0 relative">
        <p className="text-xs font-medium text-center text-black line-clamp-2">
          {category.name}
        </p>
      </div>
    </div>
  
    </div>
    </Link>
  ))}

</div>

</>
  );
};
export default CategoryCard;

